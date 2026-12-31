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

router = APIRouter(prefix="/api", tags=["Individual APIs"]);

class MessageSchema(BaseModel):
    message: str;

def generate_id():
    return str(uuid.uuid4());

producer = KafkaProducer(
    bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
    value_serializer=lambda v: json.dumps(v).encode("utf-8")
);

@captureError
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

@router.post("/redis")
@captureError
def redis_api(data: MessageSchema):

    sentry_sdk.set_tag("api", "POST /api/redis");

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

    sentry_sdk.set_tag("api", "GET /api/redis");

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

            sentry_sdk.capture_exception();

            sentry_sdk.flush(timeout=2);

    return {"redis": redis_result};

@router.get("/redis/{message_id}")
@captureError
def get_redis_api(message_id: str):

    sentry_sdk.set_tag("api", "/api/redis/{message_id}");

    sentry_sdk.set_tag("message_id", message_id);

    value = redis_client.get(message_id);

    if value is None:

        sentry_sdk.capture_message(
            f"Redis GET by id: Data Not Found for {message_id}",
            level="warning"
        );

        sentry_sdk.flush(timeout=2);

        return {"message": "Data Not Found"};

    try:

        if isinstance(value, bytes):
            value = value.decode("utf-8");

        return json.loads(value);

    except (json.JSONDecodeError, UnicodeDecodeError) as e:

        sentry_sdk.capture_exception();

        sentry_sdk.flush(timeout=2);

        raise;

@router.post("/kafka")
@captureError
def kafka_api(data: MessageSchema):

    sentry_sdk.set_tag("api", "POST /api/kafka");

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

    sentry_sdk.set_tag("api", "GET /api/kafka");

    return {"kafka": get_kafka_messages()};

@router.get("/kafka/{message_id}")
@captureError
def get_kafka_by_id(message_id: str):

    sentry_sdk.set_tag("api", "/api/kafka/{message_id}");

    sentry_sdk.set_tag("message_id", message_id);

    return {
        "id": message_id,
        "kafka": get_kafka_messages(message_id)
    };

@router.post("/rabbitmq")
@captureError
def rabbitmq_api(data: MessageSchema):

    sentry_sdk.set_tag("api", "POST /api/rabbitmq");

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

    sentry_sdk.set_tag("api", "GET /api/rabbitmq");

    return {"rabbitmq": drain_rabbitmq()};

@router.get("/rabbitmq/{message_id}")
@captureError
def get_rabbitmq_by_id_api(message_id: str):

    sentry_sdk.set_tag("api", "/api/rabbitmq/{message_id}");
    
    sentry_sdk.set_tag("message_id", message_id);

    return {"rabbitmq": drain_rabbitmq(message_id)};

@router.post("/sqs")
@captureError
def sqs_api(data: MessageSchema):

    sentry_sdk.set_tag("api", "POST /api/sqs");

    message_id = generate_id();

    payload = {
        "id": message_id,
        "message": data.message
    };

    send_sqs_message(payload);

    return {
        **payload,
        "sqs": "Message published"
    };

@router.get("/sqs")
@captureError
def get_all_sqs_api():

    sentry_sdk.set_tag("api", "GET /api/sqs");

    return {"sqs": drain_sqs()};

@router.get("/sqs/{message_id}")
@captureError
def get_sqs_by_id_api(message_id: str):

    sentry_sdk.set_tag("api", "/api/sqs/{message_id}");

    sentry_sdk.set_tag("message_id", message_id);

    return {"sqs": drain_sqs(message_id)};