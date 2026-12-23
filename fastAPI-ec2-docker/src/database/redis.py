from src.config import REDIS_URL;
import redis;

redis_client = redis.Redis.from_url(
    REDIS_URL,
    decode_responses=True
);