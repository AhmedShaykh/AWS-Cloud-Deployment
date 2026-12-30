from src.config import KAFKA_BOOTSTRAP_SERVERS, RABBITMQ_URL;
from src.database.sqs import send_sqs_message, drain_sqs;
from kafka import KafkaProducer, KafkaConsumer;
from src.database.redis import redis_client;
from src.sentry import captureError;
from pydantic import BaseModel;
from fastapi import APIRouter;
import sentry_sdk;
import pika;
import json;
import uuid;

router = APIRouter(prefix="/api", tags=["Unified Message API"]);

class MessageSchema(BaseModel):
    message: str;

def generate_id():
    return str(uuid.uuid4());

producer = KafkaProducer(
    bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
    value_serializer=lambda v: json.dumps(v).encode("utf-8")
);

@captureError
def get_kafka_messages(message_id):

    consumer = KafkaConsumer(
        "fastapi-topic",
        bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        group_id=f"fastapi-message-{uuid.uuid4()}",
        auto_offset_reset="earliest",
        enable_auto_commit=False,
        consumer_timeout_ms=5000
    );

    kafka_result = [];

    try:
        for record in consumer:

            payload = record.value;

            if payload.get("id") == message_id:
                kafka_result.append(payload);

    finally:
        consumer.close();

    return kafka_result;

@captureError
def drain_rabbitmq(message_id=None):

    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    );

    rabbitmq_result = [];

    try:
        channel = connection.channel();

        channel.queue_declare(
            queue="fastapi-queue",
            durable=True
        );

        message_count = channel.queue_declare(
            queue="fastapi-queue",
            passive=True
        ).method.message_count;

        delivery_tags = [];

        for _ in range(message_count):

            method, properties, body = channel.basic_get(
                queue="fastapi-queue",
                auto_ack=False
            );

            if method is None:
                break;

            delivery_tags.append(method.delivery_tag);

            try:
                payload = json.loads(body.decode("utf-8"));

                if message_id is None or payload.get("id") == message_id:
                    rabbitmq_result.append(payload);

            except (json.JSONDecodeError, UnicodeDecodeError) as e:

                sentry_sdk.capture_exception();

                sentry_sdk.flush(timeout=2);

        for tag in delivery_tags:

            channel.basic_nack(
                delivery_tag=tag,
                requeue=True
            );

    finally:
        connection.close();

    return rabbitmq_result;

@router.post("/message")
@captureError
def send_message(data: MessageSchema):

    sentry_sdk.set_tag("api", "POST /api/message");

    message_id = generate_id();

    payload = {
        "id": message_id,
        "message": data.message
    };

    redis_client.set(
        f"message:{message_id}",
        json.dumps(payload)
    );

    producer.send(
        "fastapi-topic",
        payload
    ).get(timeout=10);

    producer.flush();

    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    );

    try:
        channel = connection.channel();

        channel.queue_declare(
            queue="fastapi-queue",
            durable=True
        );

        channel.basic_publish(
            exchange="",
            routing_key="fastapi-queue",
            body=json.dumps(payload).encode(),
            properties=pika.BasicProperties(delivery_mode=2)
        );

    finally:
        connection.close();

    send_sqs_message(payload);

    return {
        "id": message_id,
        "message": data.message,
        "redis": "Saved",
        "kafka": "Published",
        "rabbitmq": "Published",
        "sqs": "Published"
    };

@router.get("/message/{message_id}")
@captureError
def get_message(message_id: str):

    sentry_sdk.set_tag("api", "GET /api/message/{message_id}");

    sentry_sdk.set_tag("message_id", message_id);

    redis_data = redis_client.get(
        f"message:{message_id}"
    );

    if redis_data is None:

        sentry_sdk.capture_message(
            f"Unified GET by id: Data Not Found in Redis for {message_id}",
            level="warning"
        );

        sentry_sdk.flush(timeout=2);

    try:

        if isinstance(redis_data, bytes):
            redis_data = redis_data.decode("utf-8");

        redis_result = (
            json.loads(redis_data)
            if redis_data else None
        );

    except (json.JSONDecodeError, UnicodeDecodeError) as e:

        sentry_sdk.capture_exception();
        
        sentry_sdk.flush(timeout=2);

        raise;

    kafka_result = get_kafka_messages(message_id);

    rabbitmq_result = drain_rabbitmq(message_id);

    sqs_result = drain_sqs(message_id);

    return {
        "id": message_id,
        "redis": redis_result,
        "kafka": kafka_result,
        "rabbitmq": rabbitmq_result,
        "sqs": sqs_result
    };