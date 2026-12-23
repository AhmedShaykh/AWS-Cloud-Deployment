# Install Node 22 And Packages
sudo apt-get update
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git nginx
node -v && npm -v
sudo npm install -g yarn pm2
yarn -v

# Clone Repository
git clone https://github.com/AhmedShaykh/AWS-Cloud-Engineering.git

# Your Project Folder Comes Here & Check Repo Files
cd AWS-Cloud-Engineering/next-sentry-ec2
ls

# Add Env Values, Then Press Ctrl+O, Enter, Ctrl+X
nano .env

# Install And Build
rm -f package-lock.json && rm -f .env.example
yarn install && yarn build

# Start App With PM2
pm2 start yarn --name next-sentry-ec2 -- start -H 0.0.0.0
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
pm2 save

# Setup Nginx Reverse Proxy
sudo tee /etc/nginx/sites-available/default > /dev/null << 'EOF'
server {
    listen 80;
    server_name _;
    client_max_body_size 6M;
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

# Test The Nginx Config For Syntax Errors
sudo nginx -t

# Restart Nginx To Apply The New Config
sudo systemctl restart nginx

# Wait 5 Seconds So The App Can Settle
sleep 5

# Check The App Status (It Should Say online)
pm2 status

# Show The Last 40 Log Lines To Check For Errors
pm2 logs next-sentry-ec2 --lines 40 --nostream