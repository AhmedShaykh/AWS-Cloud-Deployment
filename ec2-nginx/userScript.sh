#!/bin/bash

# Update package list
apt-get update -y

# Install Nginx
apt-get install -y nginx

# Get instance metadata (private IP)
INSTANCE_IP=$(hostname -I | awk '{print $1}')

# Create custom HTML page
cat > /var/www/html/index.html <<EOF
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AWS EBS - Instance $INSTANCE_IP</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
            background: #000;
            color: #ededed;
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
        }

        .container {
            background: #0a0a0a;
            border: 1px solid #262626;
            border-radius: 12px;
            padding: 50px;
            text-align: center;
            max-width: 600px;
            width: 90%;
        }

        h1 {
            color: #ededed;
            font-size: 2.5em;
            margin-bottom: 20px;
        }

        .info-box {
            background: #111;
            border: 1px solid #262626;
            padding: 20px;
            margin: 20px 0;
            border-radius: 8px;
        }

        .label {
            color: #a1a1a1;
            font-size: 0.9em;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 10px;
            font-weight: 600;
        }

        .value {
            color: #ededed;
            font-size: 1.5em;
            font-weight: bold;
            word-break: break-all;
        }

        .badge {
            display: inline-block;
            background: #ededed;
            color: #000;
            padding: 10px 20px;
            border-radius: 6px;
            margin-top: 20px;
            font-size: 1em;
            font-weight: 600;
        }

        .footer {
            margin-top: 30px;
            color: #a1a1a1;
            font-size: 0.9em;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>AWS Elastic Block Store</h1>

        <div class="badge">Load Balancer Test Server</div>

        <div class="info-box">
            <div class="label">Instance IP Address</div>
            <div class="value">$INSTANCE_IP</div>
        </div>

        <div class="footer">
            <p>Nginx is Running Successfully</p>
            <p>Refresh to Verify Load Balancing</p>
        </div>
    </div>
</body>
</html>
EOF

# Restart Nginx to ensure it's running
systemctl restart nginx
systemctl enable nginx

# Create a simple status file for health checks
echo "OK" > /var/www/html/health.html