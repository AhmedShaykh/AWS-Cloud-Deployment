from src.config import KAFKA_BOOTSTRAP_SERVERS, RABBITMQ_URL;
from kafka import KafkaProducer, KafkaConsumer;
from src.database.redis import redis_client;
from src.sentry import captureError;
from pydantic import BaseModel;
from fastapi import APIRouter;
import sentry_sdk;
import pika;
import json;
import uuid;

router = APIRouter(prefix="/api", tags=["Individual APIs"]);

class MessageSchema(BaseModel):
    message: str;

def generate_id():
    return str(uuid.uuid4());

producer = KafkaProducer(
    bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
    value_serializer=lambda v: json.dumps(v).encode("utf-8")
);

def get_kafka_messages(message_id=None):

    consumer = KafkaConsumer(
        "fastapi-topic",
        bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        group_id=f"fastapi-api-{uuid.uuid4()}",
        auto_offset_reset="earliest",
        enable_auto_commit=False,
        consumer_timeout_ms=5000
    );

    messages = [];

    try:
        for record in consumer:
            payload = record.value;

            if message_id is None or payload.get("id") == message_id:
                messages.append(payload);

    finally:
        consumer.close();

    return messages;

@router.post("/redis")
@captureError
def redis_api(data: MessageSchema):

    message_id = generate_id();

    payload = {
        "id": message_id,
        "message": data.message
    };

    redis_client.set(message_id, json.dumps(payload));

    return payload;

@router.get("/redis")
@captureError
def get_all_redis_api():

    redis_result = [];

    for key in redis_client.scan_iter():

        value = redis_client.get(key);

        if value is None:
            continue;

        if isinstance(value, bytes):
            value = value.decode("utf-8");

        try:
            redis_result.append(json.loads(value));

        except (json.JSONDecodeError, UnicodeDecodeError) as e:
            sentry_sdk.capture_exception(e);

    return {"redis": redis_result};

@router.get("/redis/{message_id}")
@captureError
def get_redis_api(message_id: str):

    value = redis_client.get(message_id);

    if value is None:
        return {"message": "Data Not Found"};

    if isinstance(value, bytes):
        value = value.decode("utf-8");

    return json.loads(value);

@router.post("/kafka")
@captureError
def kafka_api(data: MessageSchema):

    message_id = generate_id();

    payload = {
        "id": message_id,
        "message": data.message
    };

    producer.send(
        "fastapi-topic",
        payload
    ).get(timeout=10);

    producer.flush();

    return {
        **payload,
        "kafka": "Message published"
    };

@router.get("/kafka")
@captureError
def get_kafka_api():

    return {"kafka": get_kafka_messages()};

@router.get("/kafka/{message_id}")
@captureError
def get_kafka_by_id(message_id: str):

    return {
        "id": message_id,
        "kafka": get_kafka_messages(message_id)
    };

@router.post("/rabbitmq")
@captureError
def rabbitmq_api(data: MessageSchema):

    message_id = generate_id();

    payload = {
        "id": message_id,
        "message": data.message
    };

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

    return {
        **payload,
        "rabbitmq": "Message published"
    };

@router.get("/rabbitmq")
@captureError
def get_all_rabbitmq_api():

    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    );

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

        rabbitmq_result = [];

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

                rabbitmq_result.append(payload);

            except (json.JSONDecodeError, UnicodeDecodeError) as e:
                sentry_sdk.capture_exception(e);

        for tag in delivery_tags:

            channel.basic_nack(
                delivery_tag=tag,
                requeue=True
            );

    finally:
        connection.close();

    return {"rabbitmq": rabbitmq_result};

@router.get("/rabbitmq/{message_id}")
@captureError
def get_rabbitmq_by_id_api(message_id: str):

    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    );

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

        rabbitmq_result = [];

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

                if payload.get("id") == message_id:
                    rabbitmq_result.append(payload);

            except (json.JSONDecodeError, UnicodeDecodeError) as e:
                sentry_sdk.capture_exception(e);

        for tag in delivery_tags:

            channel.basic_nack(
                delivery_tag=tag,
                requeue=True
            );

    finally:
        connection.close();

    return {"rabbitmq": rabbitmq_result};