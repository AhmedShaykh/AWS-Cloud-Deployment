from src.sentry import captureError;
from dotenv import load_dotenv;
import sentry_sdk;
import boto3;
import json;
import os;

load_dotenv();

AWS_REGION = os.getenv("AWS_REGION") or "ap-southeast-2";

SQS_QUEUE_URL = os.getenv("SQS_QUEUE_URL");

sqs_client = boto3.client("sqs", region_name=AWS_REGION);

@captureError
def send_sqs_message(payload):

    sqs_client.send_message(
        QueueUrl=SQS_QUEUE_URL,
        MessageBody=json.dumps(payload)
    );

@captureError
def drain_sqs(message_id=None):

    received = {};

    sqs_result = [];

    try:
        for _ in range(50):

            response = sqs_client.receive_message(
                QueueUrl=SQS_QUEUE_URL,
                MaxNumberOfMessages=10,
                VisibilityTimeout=30,
                WaitTimeSeconds=1
            );

            records = response.get("Messages", []);

            if not records:
                break;

            for record in records:
                received[record["MessageId"]] = record;

        for record in received.values():

            try:
                payload = json.loads(record["Body"]);

                if message_id is None or payload.get("id") == message_id:
                    sqs_result.append(payload);

            except json.JSONDecodeError:

                sentry_sdk.capture_exception();

                sentry_sdk.flush(timeout=2);

    finally:
        records = list(received.values());

        for start in range(0, len(records), 10):

            sqs_client.change_message_visibility_batch(
                QueueUrl=SQS_QUEUE_URL,
                Entries=[
                    {
                        "Id": str(index),
                        "ReceiptHandle": record["ReceiptHandle"],
                        "VisibilityTimeout": 0
                    }
                    for index, record in enumerate(records[start:start + 10])
                ]
            );

    return sqs_result;