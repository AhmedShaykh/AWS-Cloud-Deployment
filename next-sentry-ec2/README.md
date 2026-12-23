# AWS Next.js S3 Sentry With CloudFront EC2 Deployment

Region: `ap-southeast-2` (Sydney) | Database: Neon PostgreSQL (Prisma) | Storage: S3 | CDN: CloudFront | Monitoring: Sentry | Server: EC2 Ubuntu (PM2 + Nginx) | Runtime: Node.js 22

Photo manager built with Next.js (JavaScript, App Router). Photos are uploaded to S3, served through CloudFront and their details are saved in Neon. The UI has a table view and an e-commerce style grid view, Add and Edit modals, a Delete modal, a detail page for every photo ID and a Light, Dark and System theme. It runs locally, in Docker and on EC2.

## Overview

Resources used in this project (S3 and EC2 in `ap-southeast-2`, always keep the correct Region selected in the console):

- IAM user (access key for the app and the CLI)
- S3 bucket (private, read through CloudFront)
- CloudFront distribution (with AWS WAF)
- Neon project and database (PostgreSQL)
- Sentry project
- EC2 instance `next-sentry-ec2` (Ubuntu)
- Security group `launch-wizard-1` and key pair `ec2-key`

Order of work: configure AWS, create the IAM user, create the S3 bucket, create the CloudFront distribution, launch EC2, connect, deploy, test, then build the Docker image. At the end, remove everything (Step 9).

## Endpoints

- `POST /api/photos` – create a photo (form-data: `title`, `image`)
- `GET /api/photos` – list all photos
- `GET /api/photos/:id` – get one photo
- `PUT /api/photos/:id` – update title and/or image (form-data: `title?`, `image?`)
- `DELETE /api/photos/:id` – delete a photo (S3 and database)

The image file is stored in S3 (`photos/{uuid}.ext`). Only the details are saved in Neon: `id`, `title`, `imageUrl`, `imageKey`, `createdAt`, `updatedAt`.

Allowed images: jpg, png, webp, gif, max 5 MB (change in `src/lib/s3.js`).

## Pages

- `/` – photos in table view or grid view (switch with the two icons at the top right)
- `/photos/:id` – full image and all details. It opens only when you click the ID (`#12`).
- Edit and Delete open a modal on the same page.

## Environment variables (`.env`)

```dotenv
DATABASE_URL=
AWS_REGION=ap-southeast-2
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
CLOUDFRONT_DOMAIN=
SENTRY_AUTH_TOKEN=
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_DSN=
```

`DATABASE_URL` is your Neon connection string. The tables must already exist in that database (see Commands).

---

## Step 1: Configure AWS

1. Configure credentials:

   ```bash
   aws configure
   ```

2. Verify your AWS account:

   ```bash
   aws sts get-caller-identity
   ```

3. Make sure the default Region is `ap-southeast-2`.

---

## Step 2: Create the IAM user

1. AWS Console → **IAM** → **Users** → **Create user**.
2. User name: `next-s3-user`. Do not give console access.
3. Permissions: **Attach policies directly** → `AdministratorAccess`.
4. Create the user.
5. Open the user → **Security credentials** → **Create access key** → use case **Application running outside AWS**.
6. Copy the **Access key ID** and **Secret access key**. They go into `.env`. The secret is shown only once.

---

## Step 3: Create the S3 bucket

1. AWS Console → **S3** → **Create bucket**.
2. Unique name, Region `ap-southeast-2`.
3. Keep **Block all public access** ON.
4. Create the bucket. Put its name in `S3_BUCKET_NAME`.

You do not add a bucket policy by hand. CloudFront adds it in Step 4. You do not need CORS, because uploads go through your API.

---

## Step 4: Create the CloudFront distribution

AWS Console → **CloudFront** → **Distributions** → **Create distribution**.

1. **Get started**
   - Distribution name: `next-s3-ec2`
   - Distribution type: **Single website configuration** → **Next**
2. **Specify origin**
   - Origin type: **Amazon S3**
   - S3 origin: **Browse S3** → select your bucket → **Choose**
   - Origin path: leave empty
   - Keep **Allow private S3 bucket access to CloudFront** ticked
   - **Use recommended origin settings**
   - **Use recommended cache settings tailored to serving S3 content** → **Next**
3. **Enable security**
   - **Enable security protections** (WAF)
   - Monitor mode: unticked
   - Layer 7 DDoS protection: off → **Next**
4. **Review and create** → **Create distribution**.
5. Wait until deployment finishes, then copy the **Distribution domain name** into `.env` (without `https://`):

   ```dotenv
   CLOUDFRONT_DOMAIN=dxxxxxxxxxxxxx.cloudfront.net
   ```

Note:

- Image links must be `https://CLOUDFRONT_DOMAIN/photos/UUID.jpg`. Check that `src/lib/s3.js` builds them this way. Photos saved earlier keep their old S3 link.
- If your bucket already has the old public policy, remove the `PublicReadPhotosOnly` statement (keep the CloudFront one) and turn **Block all public access** ON.
- Anyone with a CloudFront link can open that file. Do not store private files in this bucket.
- WAF is not free. The console estimates $14 for 10 million requests per month, and it has fixed monthly charges even with little traffic. For learning only, you can choose **Do not enable security protections**.

---

## Step 5: Launch the EC2 instance

AWS Console → **EC2** → **Instances** → **Launch instances** (Region `ap-southeast-2`).

### 5.1 Name and image
- Name: `next-sentry-ec2`
- Quick Start: **Ubuntu**
- AMI: **Ubuntu Server 26.04 LTS**, SSD Volume Type
- Architecture: **64-bit (x86)**

### 5.2 Instance type and key pair
- Instance type: **c7i-flex.large** (2 vCPU, 4 GiB memory)
- Key pair: `ec2-key` (create it if you do not have it)
- **Enable default AWS service access:** unticked

### 5.3 Network settings
- VPC: Default VPC
- Subnet: No preference
- Auto-assign public IP: **Enable**
- Firewall: **Create security group** (`launch-wizard-1`)
- Tick **Allow SSH traffic from** → Anywhere (`0.0.0.0/0`)
- Tick **Allow HTTPS traffic from the internet**
- Tick **Allow HTTP traffic from the internet**

Do not add port `3000` here. It is added only for a short check in Step 7.2. Nginx receives traffic on port `80` and sends it to the app.

### 5.4 Storage and launch
- Storage: **8 GiB** (default)
- Number of instances: `1`
- Click **Launch instance**
- Wait until the state is **Running** and status checks show **3/3 passed**
- Copy the **Public IPv4 address**

---

## Step 6: Connect to the instance

1. Select the instance → **Connect**.
2. Tab **In web browser** → **EC2 Instance Connect**.
3. Choose **IPv4 address**.
4. Username: `ubuntu`.
5. Click **Connect**.

---

## Step 7: Deploy the app

Run these commands in the EC2 terminal, in order.

### 7.1 Install, build and start the app

```shellscript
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
```

### 7.2 Add port 3000 and check the app

1. EC2 → **Security Groups** → `launch-wizard-1` → **Edit inbound rules**.
2. **Add rule:** Custom TCP, port `3000`, Source **Anywhere-IPv4** → **Save rules**.
3. Open `http://YOUR_PUBLIC_IP:3000`. The app should open.

At this point `http://YOUR_PUBLIC_IP` (without `:3000`) still shows **Welcome to nginx!**. This is expected.

### 7.3 Setup Nginx and check the status

```shellscript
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
```

### 7.4 Delete port 3000

1. Open `http://YOUR_PUBLIC_IP`. The app should now open without `:3000`.
2. EC2 → **Security Groups** → `launch-wizard-1` → **Edit inbound rules**.
3. **Delete** the Custom TCP `3000` rule → **Save rules**.
4. Only `22`, `80` and `443` should remain.

Note:

- Fill `.env` **before** `yarn build`. `NEXT_PUBLIC_SENTRY_DSN` is added to the app at build time.
- `client_max_body_size 6M` allows the 5 MB image upload.

---

## Step 8: Test the app

1. Open `http://YOUR_PUBLIC_IP` (use `http`, not `https`, and no `:3000`).
2. Add a photo and check that it appears in the list.
3. Check that the image link starts with your CloudFront domain.
4. Edit and delete the photo.
5. Check errors and events in the Sentry dashboard.

---

## Docker

Do this last, after the EC2 app is working. Run it on your PC. EC2 does not use Docker.

```bash
docker build -t next-s3-ec2 .
docker run -d --name next-s3-ec2 -p 3000:3000 --env-file .env next-s3-ec2
```

Stop and remove it from the terminal:

```bash
# Show Running Containers
docker ps

# Stop The Container
docker stop next-s3-ec2

# Remove The Stopped Container
docker rm next-s3-ec2

# Remove The Image
docker rmi next-s3-ec2
```

---

## Troubleshooting

- **Welcome to nginx!** page: the reverse proxy is not applied yet. Run the Nginx block and the restart command from Step 7.3, then refresh with `Ctrl+F5`.
- `502 Bad Gateway`: the app is not running. Check `pm2 status` and `pm2 logs next-sentry-ec2`.
- `http://IP:3000` does not open: expected, port `3000` is closed. Use `http://IP`, or open it temporarily (Step 7.2).
- `https://IP` does not open: no SSL certificate is set up.
- Changed `.env`: run `yarn build` and `pm2 restart next-sentry-ec2`.
- SSL mode `SECURITY WARNING` in `pm2 logs`: only a warning, the app still works. To remove it, use `sslmode=verify-full` in `DATABASE_URL`, then `pm2 restart next-sentry-ec2`.
- Disk full errors: check free space with `df -h /`.
- IP stopped working after stop/start: the public IP changes. Copy the new one.

---

## Cost control

- EC2 `c7i-flex.large` Linux On-Demand price shown in the console: $0.11072 per hour (about $81 per month if it runs all the time). Free tier or credits depend on your account.
- A stopped instance does not charge for compute, but its EBS disk is still charged.
- The public IPv4 address costs $0.005 per hour (about $3.65 per month). Free tier may cover it, depending on your account.
- S3: pay for storage and requests. A few images cost almost nothing.
- CloudFront and WAF: check Billing → Bills, especially for WAF.
- Neon: the free plan is enough for learning. Check your plan limits in the Neon Console.
- Delete test photos you no longer need.
- Set an AWS Budget alert (for example, $5).

## Security reminders

- Never commit `.env` or share the AWS secret key or `SENTRY_AUTH_TOKEN`. If a key leaks, delete it and create a new one.
- `POST`, `PUT` and `DELETE` on `/api/photos` have no login, so anyone who finds the URL can upload or delete photos. Add authentication before production.
- SSH (port `22`) open to `0.0.0.0/0` is for learning only. For EC2 Instance Connect, limit it to the Sydney range shown in the console (`13.239.158.0/29`).
- `AdministratorAccess` is for learning only, and these keys are stored on the server. Limit the IAM user to the bucket's `photos/*` for production, or use an EC2 IAM role.

## What we deliberately did not do

- **Presigned URLs:** images are served with a plain CloudFront link.
- **`next/image`:** plain `<img>` tags are used, so no image domain is needed in `next.config.mjs`.
- **`output: "standalone"`:** not used, so the Docker image is bigger but the setup is simpler.
- **Docker on EC2:** the app runs directly with PM2.
- **Elastic IP, domain and HTTPS:** not set up.

## Commands

```bash
npm install                          # Install dependencies
npm run dev                          # Run locally on port 3000
npm run build                        # Production build
npm start                            # Run the production build
npx prisma migrate dev --name init   # Create the tables (local)
npx prisma migrate deploy            # Apply migrations (server)
npx prisma generate                  # Generate the Prisma client
docker build -t next-s3-ec2 .        # Build the image
pm2 restart next-sentry-ec2          # Restart the app (EC2)
```

---

## Step 9: Remove everything (stop all charges)

1. **Terminate the EC2 instance:** EC2 → Instances → `next-sentry-ec2` → **Instance state** → **Terminate**.
2. **Delete leftovers:** the security group `launch-wizard-1` (after termination), the key pair `ec2-key` (if no other instance uses it) and any volume left under **Volumes**.
3. **Delete the CloudFront distribution:** CloudFront → select it → **Disable** → wait until deployed → **Delete**.
4. **Delete the WAF web ACL:** WAF & Shield → **Protection packs (web ACLs)** → Region scope **CloudFront (Global) and Regional** → delete the one created for this distribution. If the list shows `(0)`, it is already removed.
5. **Delete the S3 bucket:** S3 → select the bucket → **Empty** → **Delete**. Or:

   ```bash
   aws s3 rm s3://your-bucket-name --recursive
   aws s3 rb s3://your-bucket-name
   ```

6. **Delete the IAM user:** IAM → Users → `next-s3-user` → delete the access key, then delete the user.
7. **Local:** remove secrets from `.env`, then delete the container and image:

   ```bash
   docker rm -f next-s3-ec2
   docker rmi next-s3-ec2
   ```

8. **Final check:**

   ```bash
   aws ec2 describe-instances --region ap-southeast-2
   aws s3 ls
   aws cloudfront list-distributions
   aws iam list-users
   ```

   Then open Billing → Bills and confirm no charges remain.

### Removal checklist

- EC2 instance, security group, key pair: manual
- CloudFront distribution and WAF web ACL: manual
- S3 bucket and its files: manual
- IAM user and access key: manual
- `.env` secrets and Docker image: manual

### Do not delete

- Default VPC, default subnets and the `default` security group
- Your GitHub repository
- `ec2-key` or the IAM user, if another project uses them