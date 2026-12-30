from dotenv import load_dotenv;
import os;

load_dotenv()

REDIS_URL = os.getenv("REDIS_URL");

KAFKA_BOOTSTRAP_SERVERS = os.getenv("KAFKA_BOOTSTRAP_SERVERS");

RABBITMQ_URL = os.getenv("RABBITMQ_URL");

SENTRY_DSN = os.getenv("SENTRY_DSN");

SENTRY_ENVIRONMENT = os.getenv("SENTRY_ENVIRONMENT");