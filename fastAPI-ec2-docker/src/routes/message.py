from src.config import KAFKA_BOOTSTRAP_SERVERS, RABBITMQ_URL
from src.database.redis import redis_client
from fastapi import APIRouter
from pydantic import BaseModel
from kafka import KafkaProducer, KafkaConsumer
import pika
import json
import uuid


router = APIRouter(prefix="/api", tags=["Unified Message API"])


class MessageSchema(BaseModel):
    message: str


# Generate Unique ID
def generate_id():
    return str(uuid.uuid4())


# Kafka Producer
producer = KafkaProducer(
    bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
    value_serializer=lambda v: json.dumps(v).encode("utf-8")
)


# Kafka Consumer
def get_kafka_messages(message_id):

    consumer = KafkaConsumer(
        "fastapi-topic",
        bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        group_id=f"fastapi-message-{uuid.uuid4()}",
        auto_offset_reset="earliest",
        enable_auto_commit=False,
        consumer_timeout_ms=5000
    )

    kafka_result = []

    try:
        for record in consumer:

            payload = record.value

            if payload.get("id") == message_id:
                kafka_result.append(payload)

    finally:
        consumer.close()

    return kafka_result


# Unified POST
@router.post("/message")
def send_message(data: MessageSchema):

    message_id = generate_id()

    payload = {
        "id": message_id,
        "message": data.message
    }

    # Redis
    redis_client.set(
        f"message:{message_id}",
        json.dumps(payload)
    )

    # Kafka
    producer.send(
        "fastapi-topic",
        payload
    ).get(timeout=10)

    producer.flush()

    # RabbitMQ
    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    )

    try:
        channel = connection.channel()

        channel.queue_declare(
            queue="fastapi-queue",
            durable=True
        )

        channel.basic_publish(
            exchange="",
            routing_key="fastapi-queue",
            body=json.dumps(payload).encode(),
            properties=pika.BasicProperties(delivery_mode=2)
        )

    finally:
        connection.close()

    return {
        "id": message_id,
        "message": data.message,
        "redis": "Saved",
        "kafka": "Published",
        "rabbitmq": "Published"
    }


# Unified GET
@router.get("/message/{message_id}")
def get_message(message_id: str):

    # Redis
    redis_data = redis_client.get(
        f"message:{message_id}"
    )

    if isinstance(redis_data, bytes):
        redis_data = redis_data.decode("utf-8")

    redis_result = (
        json.loads(redis_data)
        if redis_data else None
    )

    # Kafka
    kafka_result = get_kafka_messages(message_id)

    # RabbitMQ
    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    )

    try:
        channel = connection.channel()

        channel.queue_declare(
            queue="fastapi-queue",
            durable=True
        )

        message_count = channel.queue_declare(
            queue="fastapi-queue",
            passive=True
        ).method.message_count

        rabbitmq_result = []
        delivery_tags = []

        for _ in range(message_count):

            method, properties, body = channel.basic_get(
                queue="fastapi-queue",
                auto_ack=False
            )

            if method is None:
                break

            delivery_tags.append(method.delivery_tag)

            try:
                payload = json.loads(body.decode("utf-8"))

                if payload.get("id") == message_id:
                    rabbitmq_result.append(payload)

            except (json.JSONDecodeError, UnicodeDecodeError):
                pass

        for tag in delivery_tags:
            channel.basic_nack(
                delivery_tag=tag,
                requeue=True
            )

    finally:
        connection.close()

    return {
        "id": message_id,
        "redis": redis_result,
        "kafka": kafka_result,
        "rabbitmq": rabbitmq_result
    }