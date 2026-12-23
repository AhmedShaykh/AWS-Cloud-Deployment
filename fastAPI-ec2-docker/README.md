# AWS FastAPI EC2 Docker API with Redis, Kafka + RabbitMQ

Python: `3.15` | App port: `8000` | Image name: `fastapi-ec2` | Network: `fastapi-ec2_default`

Order of work: create `.env`, start the services, build the image, run the container, then test.

---

## Run on GitHub Codespaces (quick steps)

Codespaces is Linux, so use `docker` commands (not `make.bat`). Create the `.env` file first (Step 1).

```bash
# 1. Start Redis, Kafka and RabbitMQ
docker compose -p fastapi-ec2 up -d

# 2. Build the image (again after every code change)
docker build -t fastapi-ec2 .

# 3. Check services, then wait about 30 seconds for Kafka
docker compose -p fastapi-ec2 ps

# 4. Run the app
docker run --rm --name fastapi-ec2 --network fastapi-ec2_default -p 8000:8000 --env-file .env -e REDIS_URL=redis://redis:6379/0 -e KAFKA_BOOTSTRAP_SERVERS=kafka:29092 -e RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672/ fastapi-ec2
```

Open port `8000` from the **Ports** tab and add `/docs` to the URL.

Stop: press `Ctrl + C` (stops the app), then:

```bash
docker compose -p fastapi-ec2 down
```

---

## Step 1: Create `.env`

```
REDIS_URL=redis://localhost:6379/0

KAFKA_BOOTSTRAP_SERVERS=localhost:9092

RABBITMQ_URL=amqp://guest:guest@localhost:5672/
```

Keep `.env` in `.gitignore`. Inside Docker these three values are overridden with the service names (`redis`, `kafka`, `rabbitmq`), because `localhost` means the app container itself.

---

## Step 2: Start Redis, Kafka and RabbitMQ

```
docker compose -p fastapi-ec2 up -d
docker compose -p fastapi-ec2 ps
```

`-p fastapi-ec2` creates the network `fastapi-ec2_default`, which the app container joins. All four services (`zookeeper`, `kafka`, `rabbitmq`, `redis`) should be running. Wait about 30 seconds for Kafka to be ready.

---

## Step 3: Build the Docker image

```
make docker-build
```

Or without `make.bat`:

```
docker build -t fastapi-ec2 .
```

Check the image:

```
docker images fastapi-ec2
```

Build the image again after every code change.

---

## Step 4: Run the container

```
make docker-run
```

Or without `make.bat`:

```
docker run --rm --name fastapi-ec2 --network fastapi-ec2_default -p 8000:8000 --env-file .env -e REDIS_URL=redis://redis:6379/0 -e KAFKA_BOOTSTRAP_SERVERS=kafka:29092 -e RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672/ fastapi-ec2
```

Logs appear in the same terminal. Press `Ctrl + C` to stop.

---

## Step 5: Test

Open `http://localhost:8000/` for the health message and `http://localhost:8000/docs` for the routes.

| Route | Body |
| ----- | ---- |
| `POST /api/redis` | `{ "key": "name", "message": "Ahmed" }` |
| `POST /api/kafka` | `{ "key": "name", "message": "Ahmed" }` |
| `POST /api/rabbitmq` | `{ "key": "name", "message": "Ahmed" }` |

Verify the data (second terminal):

```
docker exec redis redis-cli get name
docker exec kafka kafka-console-consumer --bootstrap-server kafka:29092 --topic fastapi-topic --from-beginning --max-messages 1
docker exec rabbitmq rabbitmqctl list_queues
```

RabbitMQ dashboard: `http://localhost:15672` (user `guest`, password `guest`).

---

## Step 6: Clean up

```
docker stop fastapi-ec2
docker compose -p fastapi-ec2 down
docker rmi fastapi-ec2
```

---

## Troubleshooting

| Problem | Cause | Fix |
| ------- | ----- | --- |
| `NoBrokersAvailable` | Kafka is not ready yet | Wait, then run the container again |
| `network fastapi-ec2_default not found` | Services are not started | Complete Step 2 |
| `port is already allocated` | Port `8000` is in use | Stop the other app or container |
| `.env` file not found | `.env` is missing | Complete Step 1 |

## Commands

```
make install        # install Python and dependencies
make run            # run locally (start the services first, Step 2)
make docker-build   # build the image
make docker-run     # run the container
make help           # list commands
```

---

## Manage the Docker image and containers

### Stop

```bash
docker stop fastapi-ec2                  # stop the app container (--rm removes it automatically)
docker compose -p fastapi-ec2 stop       # stop services, keep their containers
docker compose -p fastapi-ec2 start      # start them again
```

### Keep the image

The image stays on the machine until you delete it, so you can run it again without rebuilding.

```bash
docker images                                    # list images
docker save -o fastapi-ec2.tar fastapi-ec2       # optional: back up to a file
docker load -i fastapi-ec2.tar                   # restore from the file
```

### Delete the image

```bash
docker stop fastapi-ec2                  # if the app is still running
docker rmi fastapi-ec2                   # delete the app image
```

### Remove everything of this project

```bash
docker compose -p fastapi-ec2 down --rmi all -v
docker rmi fastapi-ec2
```

`--rmi all` also deletes the Redis, Kafka, Zookeeper and RabbitMQ images, and `-v` deletes their data.

### Clear unused Docker data

```bash
docker system df          # see disk usage
docker system prune -a    # delete all unused containers, networks, images and build cache
```

`docker system prune -a` also removes unused images of your other projects.