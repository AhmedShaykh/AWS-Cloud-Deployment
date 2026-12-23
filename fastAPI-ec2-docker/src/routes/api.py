from src.config import KAFKA_BOOTSTRAP_SERVERS, RABBITMQ_URL
from src.database.redis import redis_client
from fastapi import APIRouter
from pydantic import BaseModel
from kafka import KafkaProducer
import pika
import json

router = APIRouter(prefix="/api", tags=["Individual APIs"])


class MessageSchema(BaseModel):
    key: str
    message: str


# Kafka Producer
producer = KafkaProducer(
    bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
    value_serializer=lambda v: json.dumps(v).encode("utf-8")
)


# Redis API
@router.post("/redis")
def redis_api(data: MessageSchema):

    redis_client.set(data.key, data.message)

    return {
        "redis": redis_client.get(data.key)
    }


# Kafka API
@router.post("/kafka")
def kafka_api(data: MessageSchema):

    producer.send(
        "fastapi-topic",
        {
            "key": data.key,
            "message": data.message
        }
    )

    producer.flush()

    return {"kafka": "Message published"}


# RabbitMQ API
@router.post("/rabbitmq")
def rabbitmq_api(data: MessageSchema):

    connection = pika.BlockingConnection(
        pika.URLParameters(RABBITMQ_URL)
    )

    channel = connection.channel()

    channel.queue_declare(
        queue="fastapi-queue",
        durable=True
    )

    channel.basic_publish(
        exchange="",
        routing_key="fastapi-queue",
        body=data.message.encode(),
        properties=pika.BasicProperties(delivery_mode=2)
    )

    connection.close()

    return {"rabbitmq": "Message published"}