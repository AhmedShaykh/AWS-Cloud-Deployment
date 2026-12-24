# AWS FastAPI Sentry EC2 Docker Deployment

Region: `ap-southeast-2` (Sydney) | API: FastAPI | Redis, Kafka (Zookeeper), RabbitMQ | Sentry | EC2 Ubuntu (Docker)

Deployment order: **PC** (files → services → build → test → push), then **EC2** (launch → pull → run), and finally **remove everything**.

## Endpoints

- `POST /api/redis`, `GET /api/redis`, `GET /api/redis/:id`
- `POST /api/kafka`, `GET /api/kafka`, `GET /api/kafka/:id`
- `POST /api/rabbitmq`, `GET /api/rabbitmq`, `GET /api/rabbitmq/:id`
- `POST /api/message`, `GET /api/message/:id`
- `GET /sentry-debug`

## Step 1: Create the files on your PC

### 1.1 `.env`

```dotenv
DOCKER_USER=your_dockerhub_username
UI_USER=admin
UI_PASSWORD=ChangeThisPass123
APP_PORT=8000
SENTRY_DSN=
SENTRY_ENVIRONMENT=development
```

- Use only letters and numbers in `UI_PASSWORD` because it is included in the RabbitMQ URL.
- Make sure `.env` is listed in `.dockerignore`. Otherwise, secrets could be included in the image when it is pushed.

### 1.2 `docker-compose.yml` (use the same file on both your PC and EC2)

```yaml
name: fastapi-ec2

services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.9.0
    container_name: zookeeper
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

  rabbitmq:
    image: rabbitmq:3-management
    container_name: rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: ${UI_USER}
      RABBITMQ_DEFAULT_PASS: ${UI_PASSWORD}
    ports:
      - "5672:5672"
      - "15672:15672"
    volumes:
      - rabbitmq-data:/var/lib/rabbitmq

  redis:
    image: redis:7-alpine
    container_name: redis
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data

  kafka-ui:
    image: ghcr.io/kafbat/kafka-ui:latest
    container_name: kafka-ui
    depends_on:
      - kafka
    ports:
      - "8080:8080"
    environment:
      KAFKA_CLUSTERS_0_NAME: local
      KAFKA_CLUSTERS_0_BOOTSTRAPSERVERS: kafka:29092
      AUTH_TYPE: LOGIN_FORM
      SPRING_SECURITY_USER_NAME: ${UI_USER}
      SPRING_SECURITY_USER_PASSWORD: ${UI_PASSWORD}

  redis-ui:
    image: rediscommander/redis-commander:latest
    container_name: redis-ui
    depends_on:
      - redis
    ports:
      - "8081:8081"
    environment:
      REDIS_HOSTS: local:redis:6379
      HTTP_USER: ${UI_USER}
      HTTP_PASSWORD: ${UI_PASSWORD}

  fastapi-ec2:
    build: .
    image: ${DOCKER_USER}/fastapi-ec2:latest
    container_name: fastapi-ec2
    depends_on:
      - kafka
      - rabbitmq
      - redis
    ports:
      - "${APP_PORT}:8000"
    environment:
      REDIS_URL: redis://redis:6379/0
      KAFKA_BOOTSTRAP_SERVERS: kafka:29092
      RABBITMQ_URL: amqp://${UI_USER}:${UI_PASSWORD}@rabbitmq:5672/
      SENTRY_DSN: ${SENTRY_DSN}
      SENTRY_ENVIRONMENT: ${SENTRY_ENVIRONMENT}

volumes:
  zk-data:
  zk-log:
  kafka-data:
  rabbitmq-data:
  redis-data:
```

## Step 2: Run, build, test, and push from your PC

Start Docker Desktop and run these commands from your project folder.

```bash
# 1. Remove old containers and volumes (deletes local data)
docker compose down -v --remove-orphans

# 2. Pull supporting service images
docker compose pull zookeeper kafka rabbitmq redis kafka-ui redis-ui

# 3. Start supporting services
docker compose up -d --wait zookeeper kafka rabbitmq redis kafka-ui redis-ui

# 4. Build the FastAPI image
docker compose build fastapi-ec2

# 5. Start the application
docker compose up -d fastapi-ec2

# 6. Check containers
docker compose ps

# 7. Check application logs
docker compose logs --tail 40 fastapi-ec2
```

Test the API at: `http://localhost:8000/docs`

If everything works correctly, push the image:

```bash
# 8. Login to Docker Hub
docker login -u $DOCKER_USER

# 9. Push the image
docker compose push fastapi-ec2
```

## Step 3: Launch an EC2 instance

Go to EC2 → **Launch instances** (Region: `ap-southeast-2`).

- Name: `fastapi-sentry-ec2`
- AMI: **Ubuntu Server 26.04 LTS**, 64-bit (x86)
- Instance type: **c7i-flex.large**
- Key pair: `ec2-key`
- Auto-assign public IP: **Enable**
- Security group `launch-wizard-1`: allow SSH and HTTP
- Storage: **20 GiB**

Click **Launch**, wait for all **3/3 status checks to pass**, and copy the **Public IPv4 address**.

Then select the instance → **Connect** → **EC2 Instance Connect** → username: `ubuntu`.

## Step 4: Pull and run the application on EC2

### 4.1 Install Docker

```bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
```

### 4.2 Add the project files

1. Remove old containers and volumes. Ignore errors the first time if they do not exist.

```bash
sudo docker rm -f fastapi-ec2 zookeeper kafka rabbitmq redis kafka-ui redis-ui

sudo docker volume rm fastapi-ec2_rabbitmq-data fastapi-ec2_redis-data fastapi-ec2_kafka-data fastapi-ec2_zk-data fastapi-ec2_zk-log

rm -f docker-compose.prod.yml
```

2. Run `nano docker-compose.yml`, remove the old content, and paste the file from Step 1.2. Save with `Ctrl+O`, press `Enter`, then exit with `Ctrl+X`.

3. Run `nano .env` and enter the values from Step 1.1, with these changes:

```dotenv
APP_PORT=80
SENTRY_ENVIRONMENT=production
```

### 4.3 Pull and start the containers

```bash
# 1. Login if your Docker Hub repository is private
sudo docker login

# 2. Pull all images
sudo docker compose pull

# 3. Start supporting services first
sudo docker compose up -d --wait zookeeper kafka rabbitmq redis kafka-ui redis-ui

# 4. Start the application without building on EC2
sudo docker compose up -d --no-build fastapi-ec2

# 5. Check containers
sudo docker compose ps

# 6. Check application logs
sudo docker compose logs --tail 40 fastapi-ec2
```

## Step 5: Test the deployment

- API documentation: `http://YOUR_PUBLIC_IP/docs`
- Send a request to `POST /api/message`, then retrieve it using `GET /api/message/:id`.
- If you need the management UIs, add ports `8080`, `8081`, and `15672` to the EC2 security group. Set the source to **My IP only**.
- Kafka UI: `:8080`
- Redis UI: `:8081`
- RabbitMQ Management UI: `:15672`

## Step 6: Update the application

Whenever you change your FastAPI code, follow this exact sequence.

### 6.1 PC: Stop, remove, rebuild, test, and push

```bash
# 1. Stop and remove the old application container
docker compose rm -f -s fastapi-ec2

# 2. Remove the old application image
docker image rm ${DOCKER_USER}/fastapi-ec2:latest

# 3. Build the updated application image
docker compose build fastapi-ec2

# 4. Start the updated application
docker compose up -d fastapi-ec2

# 5. Check containers
docker compose ps

# 6. Check application logs
docker compose logs --tail 40 fastapi-ec2
```

Test the updated API at: `http://localhost:8000/docs`

If everything works correctly:

```bash
# 7. Push the updated image to Docker Hub
docker compose push fastapi-ec2
```

### 6.2 EC2: Stop, remove, pull, and run the updated image

```bash
# 1. Stop and remove the old application container
sudo docker compose rm -f -s fastapi-ec2

# 2. Remove the old application image
sudo docker image rm ${DOCKER_USER}/fastapi-ec2:latest

# 3. Pull the updated image from Docker Hub
sudo docker compose pull fastapi-ec2

# 4. Start the updated application without building
sudo docker compose up -d --no-build fastapi-ec2

# 5. Check containers
sudo docker compose ps

# 6. Check application logs
sudo docker compose logs --tail 40 fastapi-ec2
```

Test the updated API at: `http://YOUR_PUBLIC_IP/docs`

**Note:** Only the FastAPI application container and image are replaced during updates. Redis, Kafka, Zookeeper, RabbitMQ, their containers, and their volumes remain running.

## Troubleshooting

- Check container status: `sudo docker compose ps`
- Check logs: `sudo docker compose logs --tail 100 kafka` (or replace `kafka` with `fastapi-ec2` or `rabbitmq`).
- RabbitMQ login fails: the old password may still be stored in the existing volume. Run the cleanup commands from Step 4.2.
- Check disk space: `df -h /`
- The public IP address may change after stopping and starting the instance.

## Step 7: Remove everything

### 7.1 Remove everything from EC2

```bash
# 1. Stop and remove containers, volumes, and Compose-managed images
sudo docker compose down -v --rmi all --remove-orphans

# 2. Remove any remaining project containers if present
sudo docker rm -f fastapi-ec2 zookeeper kafka rabbitmq redis kafka-ui redis-ui

# 3. Check remaining containers
sudo docker ps -a

# 4. Check remaining images
sudo docker images

# 5. Check remaining volumes
sudo docker volume ls
```

### 7.2 Remove AWS resources

1. **Terminate** the EC2 instance.
2. After termination, delete `launch-wizard-1` if it is no longer needed.
3. Delete `ec2-key` if no other instance uses it.
4. Check for remaining **Volumes**, **Snapshots**, and **Elastic IPs**.
5. Delete the Docker Hub repository.

### 7.3 Remove everything from your PC

```bash
# 1. Stop and remove containers, volumes, and Compose-managed images
docker compose down -v --rmi all --remove-orphans

# 2. Check remaining containers
docker ps -a

# 3. Check remaining images
docker images

# 4. Check remaining volumes
docker volume ls
```

6. Check **Billing → Bills** for any remaining charges.

Do not delete the default VPC or the `default` security group.

## Cost and security

- `c7i-flex.large`: approximately **$0.11072/hour**.
- Public IPv4 address: **$0.005/hour**.
- EBS storage continues to incur charges even when the EC2 instance is stopped.
- Never commit `.env` to Git.
- The API does not have authentication enabled. This setup is intended for learning purposes.