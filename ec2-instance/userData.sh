#!/bin/bash

# Update System Packages
sudo apt-get update -y

# Upgrade Existing Packages
sudo apt-get upgrade -y

# Install Nginx
sudo apt-get install nginx -y

# Start Nginx Service
sudo systemctl start nginx

# Enable Nginx To Start On Boot
sudo systemctl enable nginx

# Check Nginx Status
sudo systemctl status nginx --no-pager

# Log Completion
echo "User data script completed successfully at $(date)" | sudo tee /var/log/userdata.log