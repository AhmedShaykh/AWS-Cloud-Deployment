# PC: Build And Start All Containers
docker compose up -d --build --remove-orphans

# Check Containers And Logs
docker compose ps
docker compose logs --tail 40 fastapi-sqs

# Load Docker Hub Username, Login And Push (Same For Private Or Public)
docker login -u $DOCKER_USER
docker compose push fastapi-sqs

# EC2: Install Docker And Compose
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker

# Add Compose File And Env Values, Then Press Ctrl+O, Enter, Ctrl+X
nano docker-compose.yml
nano .env

# Login, Pull And Start
sudo docker login
sudo docker compose pull
sudo docker compose up -d --no-build --remove-orphans

# Check Containers And Logs
sudo docker compose ps
sudo docker compose logs --tail 40 fastapi-sqs

# PC: Remove Old, Build, Start And Push
docker compose rm -f -s fastapi-sqs
docker image rm $DOCKER_USER/fastapi-sqs:latest
docker compose up -d --build fastapi-sqs
docker compose push fastapi-sqs

# EC2: Remove Old, Pull And Start
sudo docker compose rm -f -s fastapi-sqs
sudo docker image rm $DOCKER_USER/fastapi-sqs:latest
sudo docker compose pull fastapi-sqs
sudo docker compose up -d --no-build fastapi-sqs

# EC2: Remove Everything And Logout
sudo docker compose down -v --rmi all --remove-orphans
sudo docker logout

# PC: Remove Everything And Logout
docker compose down -v --rmi all --remove-orphans
docker logout