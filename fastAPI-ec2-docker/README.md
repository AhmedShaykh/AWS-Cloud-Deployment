# AWS FastAPI Sentry EC2 Docker Deployment

Region: `ap-southeast-2` (Sydney) \| API: FastAPI \| Redis, Kafka
(Zookeeper), RabbitMQ \| Sentry \| EC2 Ubuntu (Docker)

Deployment order: **PC** (files → services → build → test → push), then
**EC2** (launch → pull → run), and finally **remove everything**.

## Endpoints

-   `POST /api/redis`, `GET /api/redis`, `GET /api/redis/:id`
-   `POST /api/kafka`, `GET /api/kafka`, `GET /api/kafka/:id`
-   `POST /api/rabbitmq`, `GET /api/rabbitmq`, `GET /api/rabbitmq/:id`
-   `POST /api/message`, `GET /api/message/:id`
-   `GET /sentry-debug`

------------------------------------------------------------------------

## Step 1: Create the files on your PC

### 1.1 `.env`

``` dotenv
DOCKER_USER=your_dockerhub_username
UI_USER=admin
UI_PASSWORD=ChangeThisPass123
APP_PORT=8000
SENTRY_DSN=
SENTRY_ENVIRONMENT=development
```

-   Use only letters and numbers in `UI_PASSWORD` because it is included
    in the RabbitMQ URL.
-   Make sure `.env` is listed in `.dockerignore`. Otherwise, secrets
    could be included in the image when it is pushed.

### 1.2 `docker-compose.yml` (use the same file on both your PC and EC2)

``` yaml
name: fastapi-ec2

services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.9.0
    container_name: zookeeper
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
    ports:
      - "2181:2181"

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

  rabbitmq:
    image: rabbitmq:3-management
    container_name: rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: ${UI_USER}
      RABBITMQ_DEFAULT_PASS: ${UI_PASSWORD}
    ports:
      - "5672:5672"
      - "15672:15672"

  redis:
    image: redis:7-alpine
    container_name: redis
    ports:
      - "6379:6379"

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
```

------------------------------------------------------------------------

## Step 2: Run, build, test, and push from your PC

Start Docker Desktop and run these commands from your project folder.

``` bash
# 1. Remove the old containers and volumes (this deletes local data)
docker compose down -v --remove-orphans

# 2. Pull the service images
docker compose pull zookeeper kafka rabbitmq redis kafka-ui redis-ui

# 3. Start the services
docker compose up -d --wait zookeeper kafka rabbitmq redis kafka-ui redis-ui

# 4. Build the application image
docker compose build fastapi-ec2

# 5. Start the application container
docker compose up -d fastapi-ec2
docker compose ps
docker compose logs --tail 40 fastapi-ec2
```

Test the API at: `http://localhost:8000/docs`

If everything works correctly, push the image:

``` bash
docker login
docker compose push fastapi-ec2
```

------------------------------------------------------------------------

## Step 3: Launch an EC2 instance

Go to EC2 → **Launch instances** (Region: `ap-southeast-2`).

-   Name: `fastapi-sentry-ec2`
-   AMI: **Ubuntu Server 26.04 LTS**, 64-bit (x86)
-   Instance type: **c7i-flex.large**
-   Key pair: `ec2-key`
-   Auto-assign public IP: **Enable**
-   Security group `launch-wizard-1`: allow SSH and HTTP
-   Storage: **20 GiB**

Click **Launch**, wait for all **3/3 status checks to pass**, and copy
the **Public IPv4 address**.

Then select the instance → **Connect** → **EC2 Instance Connect** →
username: `ubuntu`.

------------------------------------------------------------------------

## Step 4: Pull and run the application on EC2

### 4.1 Install Docker

``` bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
```

### 4.2 Add the project files

1.  Remove any old containers and data. Ignore errors the first time if
    the containers or volumes do not exist:

``` bash
sudo docker rm -f fastapi-ec2 zookeeper kafka rabbitmq redis kafka-ui redis-ui
sudo docker volume rm fastapi-ec2_rabbitmq-data fastapi-ec2_redis-data fastapi-ec2_kafka-data fastapi-ec2_zk-data fastapi-ec2_zk-log
rm -f docker-compose.prod.yml
```

2.  Run `nano docker-compose.yml`, remove the old content, and paste the
    file from Step 1.2. Save with `Ctrl+O`, press `Enter`, then exit
    with `Ctrl+X`.
3.  Run `nano .env` and enter the values from Step 1.1, with these
    changes:

``` dotenv
APP_PORT=80
SENTRY_ENVIRONMENT=production
```

### 4.3 Pull and start the containers

``` bash
# Pull all images (the app image is pulled from Docker Hub)
sudo docker compose pull

# Start the supporting services first
sudo docker compose up -d --wait zookeeper kafka rabbitmq redis kafka-ui redis-ui

# Start the app without building it on EC2
sudo docker compose up -d --no-build fastapi-ec2

sudo docker compose ps
sudo docker compose logs --tail 40 fastapi-ec2
```

If your Docker Hub repository is private, log in first:

``` bash
sudo docker login
```

------------------------------------------------------------------------

## Step 5: Test the deployment

-   API documentation: `http://YOUR_PUBLIC_IP/docs`
-   Send a request to `POST /api/message`, then retrieve it using
    `GET /api/message/:id`.
-   If you need the management UIs, add ports `8080`, `8081`, and
    `15672` to the EC2 security group. Set the source to **My IP only**.
-   Kafka UI: `:8080`
-   Redis UI: `:8081`
-   RabbitMQ Management UI: `:15672`

## Step 6: Update the application

On your PC:

``` bash
docker compose build fastapi-ec2
docker compose push fastapi-ec2
```

On EC2:

``` bash
sudo docker compose pull fastapi-ec2
sudo docker compose up -d --no-build fastapi-ec2
```

## Troubleshooting

-   Check container status: `sudo docker compose ps`
-   Check logs: `sudo docker compose logs --tail 100 kafka` (or replace
    `kafka` with `fastapi-ec2` or `rabbitmq`).
-   RabbitMQ login fails: the old password may still be stored in the
    existing volume. Run the cleanup commands from Step 4.2.
-   Check disk space: `df -h /`
-   The public IP address may change after stopping and starting the
    instance.

------------------------------------------------------------------------

## Step 7: Remove everything

1.  On EC2, run: `sudo docker compose down -v --rmi all`
2.  **Terminate** the EC2 instance.
3.  After termination, delete `launch-wizard-1` if it is no longer
    needed.
4.  Delete `ec2-key` if no other instance uses it.
5.  Check for remaining **Volumes**, **Snapshots**, and **Elastic IPs**.
6.  Delete the Docker Hub repository.
7.  On your PC, run: `docker compose down -v --rmi all`
8.  Check **Billing → Bills** for any remaining charges.

Do not delete the default VPC or the `default` security group.

## Cost and security

-   `c7i-flex.large`: approximately **\$0.11072/hour**.
-   Public IPv4 address: **\$0.005/hour**.
-   EBS storage continues to incur charges even when the EC2 instance is
    stopped.
-   Never commit `.env` to Git.
-   The API does not have authentication enabled. This setup is intended
    for learning purposes.