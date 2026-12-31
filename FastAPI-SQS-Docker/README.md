# AWS FastAPI Sentry SQS + EC2 Docker Deployment

Region: `ap-southeast-2` (Sydney) | API: FastAPI | Services: Redis Stack, Kafka (Zookeeper), RabbitMQ, Amazon SQS | Monitoring: Sentry | Server: EC2 Ubuntu (Docker)

FastAPI app with Redis, Kafka, RabbitMQ and Amazon SQS APIs. The image is built, tested and pushed to a private Docker Hub repository from your PC, then pulled and run on EC2. All Docker commands are also in `docker.sh`.

## Overview

Resources used in this project (EC2 in `ap-southeast-2`, always keep the correct Region selected in the console):

- Docker Hub repository `fastapi-sqs` (private)
- Sentry project
- SQS queue `fastapi-sqs-queue`
- IAM user `fastapi-sqs-user`
- EC2 instance `fastapi-sqs-ec2` (Ubuntu)
- Security group `launch-wizard-1` and key pair `ec2-key`

Order of work: create the files, build, test and push from your PC, launch EC2, connect, deploy, test, then update when the code changes. At the end, remove everything (Step 8).

## Endpoints

- `POST /api/redis`, `GET /api/redis`, `GET /api/redis/:id`
- `POST /api/kafka`, `GET /api/kafka`, `GET /api/kafka/:id`
- `POST /api/rabbitmq`, `GET /api/rabbitmq`, `GET /api/rabbitmq/:id`
- `POST /api/sqs`, `GET /api/sqs`, `GET /api/sqs/:id`
- `POST /api/message`, `GET /api/message/:id`
- `GET /sentry-debug`

## Environment variables (`.env`)

Replace `your_dockerhub_username` everywhere with your own Docker Hub username.

```dotenv
DOCKER_USER=your_dockerhub_username
UI_USER=admin
UI_PASSWORD=ChangeThisPass123
APP_PORT=8000
AWS_REGION=ap-southeast-2
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
SQS_QUEUE_URL=
SENTRY_DSN=
SENTRY_ENVIRONMENT=development
```

- Use only letters and numbers in `UI_PASSWORD` because it is included in the RabbitMQ URL.
- Make sure `.env` is listed in `.dockerignore`. Otherwise, secrets could be included in the image when it is pushed.

---

## Step 1: Create the files on your PC

1. Create `.env` with the values shown above.
2. Create `docker-compose.yml` (use the same file on both your PC and EC2):

```yaml
name: fastapi-sqs

services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.9.0
    container_name: zookeeper
    restart: unless-stopped
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
    ports:
      - "2181:2181"
    volumes:
      - zk-data:/var/lib/zookeeper/data
      - zk-log:/var/lib/zookeeper/log

  kafka:
    image: confluentinc/cp-kafka:7.9.0
    container_name: kafka
    restart: unless-stopped
    depends_on:
      - zookeeper
    ports:
      - "9092:9092"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_LISTENERS: PLAINTEXT://0.0.0.0:29092,PLAINTEXT_HOST://0.0.0.0:9092
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:29092,PLAINTEXT_HOST://localhost:9092
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: PLAINTEXT:PLAINTEXT,PLAINTEXT_HOST:PLAINTEXT
      KAFKA_INTER_BROKER_LISTENER_NAME: PLAINTEXT
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    volumes:
      - kafka-data:/var/lib/kafka/data
    healthcheck:
      test: [ "CMD", "kafka-broker-api-versions", "--bootstrap-server", "kafka:29092" ]
      interval: 10s
      timeout: 10s
      retries: 12
      start_period: 30s

  rabbitmq:
    image: rabbitmq:3-management
    container_name: rabbitmq
    restart: unless-stopped
    environment:
      RABBITMQ_DEFAULT_USER: ${UI_USER}
      RABBITMQ_DEFAULT_PASS: ${UI_PASSWORD}
    ports:
      - "5672:5672"
      - "15672:15672"
    volumes:
      - rabbitmq-data:/var/lib/rabbitmq
    healthcheck:
      test: [ "CMD", "rabbitmq-diagnostics", "-q", "check_port_connectivity" ]
      interval: 10s
      timeout: 10s
      retries: 12
      start_period: 20s

  redis:
    image: redis/redis-stack:latest
    container_name: redis
    restart: unless-stopped
    ports:
      - "6379:6379"
      - "8001:8001"
    volumes:
      - redis-data:/data

  kafka-ui:
    image: ghcr.io/kafbat/kafka-ui:latest
    container_name: kafka-ui
    restart: unless-stopped
    depends_on:
      kafka:
        condition: service_healthy
    ports:
      - "8080:8080"
    environment:
      KAFKA_CLUSTERS_0_NAME: local
      KAFKA_CLUSTERS_0_BOOTSTRAPSERVERS: kafka:29092
      AUTH_TYPE: LOGIN_FORM
      SPRING_SECURITY_USER_NAME: ${UI_USER}
      SPRING_SECURITY_USER_PASSWORD: ${UI_PASSWORD}

  fastapi-sqs:
    build: .
    image: ${DOCKER_USER}/fastapi-sqs:latest
    container_name: fastapi-sqs
    restart: unless-stopped
    depends_on:
      kafka:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy
      redis:
        condition: service_started
    ports:
      - "${APP_PORT}:8000"
    environment:
      REDIS_URL: redis://redis:6379/0
      KAFKA_BOOTSTRAP_SERVERS: kafka:29092
      RABBITMQ_URL: amqp://${UI_USER}:${UI_PASSWORD}@rabbitmq:5672/
      AWS_REGION: ${AWS_REGION}
      AWS_ACCESS_KEY_ID: ${AWS_ACCESS_KEY_ID}
      AWS_SECRET_ACCESS_KEY: ${AWS_SECRET_ACCESS_KEY}
      SQS_QUEUE_URL: ${SQS_QUEUE_URL}
      SENTRY_DSN: ${SENTRY_DSN}
      SENTRY_ENVIRONMENT: ${SENTRY_ENVIRONMENT}

volumes:
  zk-data:
  zk-log:
  kafka-data:
  rabbitmq-data:
  redis-data:
```

---

## Step 2: Create the SQS queue, then run, build, test and push

### 2.1 Create the queue

1. AWS Console → **SQS** (Region `ap-southeast-2`) → **Create queue**.
2. Type: **Standard**. Name: `fastapi-sqs-queue`.
3. Keep the default settings and do not add a dead-letter queue (every GET receives the messages again).
4. Click **Create queue**, then copy the **URL**.

### 2.2 Access for your PC (IAM user)

Your app on the PC needs **access keys** to prove who it is.

1. **IAM** → **Users** → **Create user** → `fastapi-sqs-user`.
2. **Attach policies directly** → select `AdministratorAccess` → **Create user**.
3. Open the user → **Security credentials** → **Create access key** → **Local code**.
4. Copy both keys. The secret key is shown **only once**.

`AdministratorAccess` is fine for learning. Use a limited policy in production.

### 2.3 Fill the `.env` file on your PC

```dotenv
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
SQS_QUEUE_URL=https://sqs.ap-southeast-2.amazonaws.com/your_account_id/fastapi-sqs-queue
```

- The two keys come from the IAM user (Step 2.2).
- The URL comes from SQS, not IAM: **SQS** → `fastapi-sqs-queue` → **Details** → **URL**.
- Never commit these values to Git.

### How it connects

- `src/database/sqs.py` reads `AWS_REGION` and `SQS_QUEUE_URL`, and `boto3` finds the credentials (keys from `.env` on both your PC and EC2).
- `POST /api/sqs` sends a message. `GET /api/sqs` reads messages and makes them visible again without deleting them.
- Reading is for testing: it covers up to about 500 messages, and SQS removes messages after 4 days by default.

Start Docker Desktop and run these commands from your project folder. If you use `uv.lock`, run `uv lock` first so `boto3` is added.

### 2.4 Run, build and test

```shellscript
# Remove Old Containers And Volumes (Deletes Local Data)
docker compose down -v --remove-orphans

# Pull Supporting Service Images
docker compose pull zookeeper kafka rabbitmq redis kafka-ui

# Start Supporting Services
docker compose up -d --wait zookeeper kafka rabbitmq redis kafka-ui

# Build The FastAPI Image
docker compose build fastapi-sqs

# Start The Application
docker compose up -d fastapi-sqs

# Check Containers
docker compose ps

# Check Application Logs
docker compose logs --tail 40 fastapi-sqs
```

Test the API at `http://localhost:8000/docs`.

### 2.5 Push the image (private or public)

Run this only if everything works correctly. The push command is the same for both. The repository setting on Docker Hub decides whether the image is private or public.

Before the first push, create the repository on Docker Hub: **Create repository** → name `fastapi-sqs` → choose **Private** or **Public** → **Create**.

```shellscript
# Login To Docker Hub
docker login

# Push The Image (Private Or Public)
docker compose push fastapi-sqs
```

- To change it later: open the repository → **Settings** → **Make private** or **Make public**.
- If you push without creating the repository, it gets your account's default privacy.
- The free Docker plan includes only 1 private repository.

---

## Step 3: Launch the EC2 instance

AWS Console → **EC2** → **Instances** → **Launch instances** (Region `ap-southeast-2`).

### 3.1 Name and image
- Name: `fastapi-sqs-ec2`
- AMI: **Ubuntu Server 26.04 LTS**
- Architecture: **64-bit (x86)**

### 3.2 Instance type and key pair
- Instance type: **c7i-flex.large**
- Key pair: `ec2-key`

### 3.3 Network settings
- Auto-assign public IP: **Enable**
- Security group `launch-wizard-1`: allow SSH and HTTP

### 3.4 Storage and launch
- Storage: **20 GiB**
- Click **Launch instance**
- Wait until status checks show **3/3 passed**
- Copy the **Public IPv4 address**

---

## Step 4: Connect to the instance

1. Select the instance → **Connect**.
2. Choose **EC2 Instance Connect**.
3. Username: `ubuntu`.
4. Click **Connect**.

---

## Step 5: Deploy the app

Run these commands in the EC2 terminal, in order.

### 5.1 Install Docker

```shellscript
# Install Docker And Compose
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
```

### 5.2 Add the project files

1. Remove old containers and volumes. Ignore errors the first time if they do not exist.

```shellscript
# Remove Old Containers
sudo docker rm -f fastapi-sqs zookeeper kafka rabbitmq redis kafka-ui

# Remove Old Volumes
sudo docker volume rm fastapi-sqs_rabbitmq-data fastapi-sqs_redis-data fastapi-sqs_kafka-data fastapi-sqs_zk-data fastapi-sqs_zk-log

# Remove Old Compose File
rm -f docker-compose.prod.yml
```

2. Run `nano docker-compose.yml`, remove the old content, and paste the file from Step 1. Save with `Ctrl+O`, press `Enter`, then exit with `Ctrl+X`.
3. Run `nano .env` and enter the values from **Environment variables**, with these changes:

```dotenv
APP_PORT=80
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
SQS_QUEUE_URL=https://sqs.ap-southeast-2.amazonaws.com/your_account_id/fastapi-sqs-queue
SENTRY_ENVIRONMENT=production
```

These keys have full admin access. Delete the access key when you finish learning.

### 5.3 Pull and start the containers

```shellscript
# Login To Docker Hub (Required For The Private Image)
sudo docker login

# Pull All Images
sudo docker compose pull

# Start Supporting Services First
sudo docker compose up -d --wait zookeeper kafka rabbitmq redis kafka-ui

# Start The Application Without Building On EC2
sudo docker compose up -d --no-build fastapi-sqs

# Check Containers
sudo docker compose ps

# Check Application Logs
sudo docker compose logs --tail 40 fastapi-sqs
```

---

## Step 6: Test the app

1. Open the API documentation at `http://YOUR_PUBLIC_IP/docs`.
2. Send a request to `POST /api/sqs`, then check `GET /api/sqs`.
3. Send a request to `POST /api/message`, then retrieve it using `GET /api/message/:id`.
4. If you need the management UIs, add ports `8080`, `8001`, and `15672` to the security group. Set the source to **My IP** only.
   - Kafka UI: `:8080`
   - Redis Stack UI (Redis Insight): `:8001` (it has no login, so keep it on **My IP**)
   - RabbitMQ Management UI: `:15672`

---

## Step 7: Update the app

Whenever you change your FastAPI code, follow this exact sequence. Only the FastAPI container and image are replaced. Redis, Kafka, Zookeeper, RabbitMQ and their volumes remain running.

### 7.1 PC: stop, remove, rebuild and test

```shellscript
# Stop And Remove The Old Application Container
docker compose rm -f -s fastapi-sqs

# Remove The Old Application Image
docker image rm your_dockerhub_username/fastapi-sqs:latest

# Build The Updated Application Image
docker compose build fastapi-sqs

# Start The Updated Application
docker compose up -d fastapi-sqs

# Check Containers
docker compose ps

# Check Application Logs
docker compose logs --tail 40 fastapi-sqs
```

Test the updated API at `http://localhost:8000/docs`.

### 7.2 PC: push the updated image

Run this only if everything works correctly. The repository stays private.

```shellscript
# Push The Updated Image To The Private Repository
docker compose push fastapi-sqs
```

### 7.3 EC2: stop, remove, pull and run

```shellscript
# Stop And Remove The Old Application Container
sudo docker compose rm -f -s fastapi-sqs

# Remove The Old Application Image
sudo docker image rm your_dockerhub_username/fastapi-sqs:latest

# Pull The Updated Image From Docker Hub
sudo docker compose pull fastapi-sqs

# Start The Updated Application Without Building
sudo docker compose up -d --no-build fastapi-sqs

# Check Containers
sudo docker compose ps

# Check Application Logs
sudo docker compose logs --tail 40 fastapi-sqs
```

Test the updated API at `http://YOUR_PUBLIC_IP/docs`.

---

## Troubleshooting

- `NoCredentialsError`: check the keys in `.env` (PC and EC2).
- `AccessDenied`: check that `AdministratorAccess` is on `fastapi-sqs-user`.
- `pull access denied` or `repository does not exist`: run `sudo docker login` on EC2 and check the username.
- Container not running: check `sudo docker compose ps`.
- Errors in a service: check `sudo docker compose logs --tail 100 kafka` (or replace `kafka` with `fastapi-sqs` or `rabbitmq`).
- RabbitMQ login fails: the old password may still be stored in the existing volume. Run the cleanup commands from Step 5.2.
- Disk full errors: check free space with `df -h /`.
- IP stopped working after stop/start: the public IP may change. Copy the new one.

---

## Cost control

- EC2 `c7i-flex.large`: approximately $0.11072 per hour.
- SQS: the first 1 million requests each month are free.
- Public IPv4 address: $0.005 per hour.
- EBS storage continues to incur charges even when the EC2 instance is stopped.

## Security reminders

- Never commit `.env` to Git.
- The API does not have authentication enabled. This setup is intended for learning purposes.
- The `fastapi-sqs-user` key has full admin access. Never commit it or put it in the Docker image.

---

## Step 8: Remove everything (stop all charges)

1. **Clean the EC2 server** (before terminating it):

   ```shellscript
   # Stop And Remove Containers, Volumes And Images
   sudo docker compose down -v --rmi all --remove-orphans

   # Remove Any Remaining Project Containers
   sudo docker rm -f fastapi-sqs zookeeper kafka rabbitmq redis kafka-ui

   # Logout From Docker Hub
   sudo docker logout

   # Check Remaining Containers, Images And Volumes
   sudo docker ps -a
   sudo docker images
   sudo docker volume ls
   ```

2. **Terminate the EC2 instance:** EC2 → Instances → `fastapi-sqs-ec2` → **Instance state** → **Terminate**.
3. **Delete leftovers:** the security group `launch-wizard-1` (after termination), the key pair `ec2-key` (if no other instance uses it) and any item left under **Volumes**, **Snapshots** or **Elastic IPs**.
4. **Delete the SQS queue:** SQS → `fastapi-sqs-queue` → **Delete**.
5. **Delete the IAM user:** IAM → Users → `fastapi-sqs-user` → **Security credentials** → deactivate and delete the access key, then delete the user.
6. **Delete the Docker Hub repository:** Docker Hub → `fastapi-sqs` → **Settings** → **Delete repository** → type the name to confirm.
7. **Delete the Sentry project:** Sentry → **Settings** → **Projects** → select the project → **Remove Project**.
8. **Local:** remove secrets from `.env`, then clean your PC:

   ```shellscript
   # Stop And Remove Containers, Volumes And Images
   docker compose down -v --rmi all --remove-orphans

   # Logout From Docker Hub
   docker logout

   # Check Remaining Containers, Images And Volumes
   docker ps -a
   docker images
   docker volume ls
   ```

9. **Final check** (needs AWS CLI with a login other than the deleted `fastapi-sqs-user`):

    ```shellscript
    aws ec2 describe-instances --region ap-southeast-2
    aws ec2 describe-volumes --region ap-southeast-2
    aws ec2 describe-addresses --region ap-southeast-2
    aws sqs list-queues --region ap-southeast-2
    aws iam list-users
    ```

    Then open **Billing → Bills** and confirm no charges remain.

### Removal checklist

- EC2 containers, volumes and images: command
- EC2 instance, security group, key pair: manual
- Volumes, Snapshots, Elastic IPs: manual check
- SQS queue: manual
- IAM user and access key: manual
- Docker Hub repository: manual
- Sentry project: manual
- `.env` secrets: manual
- PC containers, volumes and images: command

### Do not delete

- Default VPC, default subnets and the `default` security group
- Your GitHub repository
- `ec2-key` or the IAM user, if another project uses them