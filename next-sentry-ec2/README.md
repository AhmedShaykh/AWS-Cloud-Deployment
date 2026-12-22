# AWS Next.js S3 Sentry With CloudFront EC2 Deployment

Region: `ap-southeast-2` (Sydney) | Database: Neon PostgreSQL (Prisma) | Storage: S3 | Runtime: Node.js 22

Photo manager built with Next.js (JavaScript, App Router). Photos are uploaded to S3 and their details are saved in Neon. The UI has a table view and an e-commerce style grid view, Add and Edit modals, a Delete modal, a detail page for every photo ID and a Light, Dark and System theme. It runs locally, in Docker and (next) on EC2.

This README covers everything up to a working app on your PC. EC2 deployment comes in a separate README (see "Next: EC2").

## Overview

Resources used in this project (S3 in `ap-southeast-2`, always keep the correct Region selected in the console):

- IAM user (access key for the app and the CLI)
- S3 bucket (`photos/` public read)
- Neon project and database (PostgreSQL)

Order of work: configure AWS, create the IAM user, create the S3 bucket, create the Neon database, install the project, run the migration, test locally, build the Docker image. At the end, remove everything (Cleanup).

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
3. Block Public Access: keep the two **ACL** options ON, turn OFF the two **bucket policy** options, and tick the acknowledgement.
4. Create the bucket.
5. Bucket → **Permissions** → **Bucket policy** → paste (replace `BUCKET_NAME`):

   ```json
   {
       "Version": "2012-10-17",
       "Statement": [
           {
               "Sid": "PublicReadPhotosOnly",
               "Effect": "Allow",
               "Principal": "*",
               "Action": "s3:GetObject",
               "Resource": "arn:aws:s3:::BUCKET_NAME/photos/*"
           }
       ]
   }
   ```

Note:

- The app saves the image link in the database and shows it with a normal `<img>` tag, so `photos/*` must be readable. The link looks like `https://BUCKET_NAME.s3.ap-southeast-2.amazonaws.com/photos/UUID.jpg`.
- File names are random UUIDs, but anyone who has a link can open the image.
- Always write `/photos/*` in Resource. If you write `/*`, everything in the bucket becomes public.
- Upload and delete go through your API using the IAM user keys. The bucket itself never accepts public writes.
- You do not need CORS, because the browser never talks to S3 directly.

---

## Cost control

- S3: pay for storage and requests. A few images cost almost nothing.
- Neon: the free plan is enough for learning. Check your plan limits in the Neon Console.
- Delete test photos you no longer need.
- Set an AWS Budget alert (for example, $5).

## Security reminders

- Never commit `.env` or share the AWS secret key. If it leaks, delete the access key in IAM and create a new one.
- `POST`, `PUT` and `DELETE` on `/api/photos` have no login, so anyone who finds the URL can upload or delete photos. Add authentication before production.
- `photos/*` is public read. Do not store private images in this bucket.
- Keep the IAM policy limited to `photos/*`.

## What we deliberately did not do

- **Presigned URLs / private bucket:** the app saves a plain image link. A private bucket needs extra code.
- **CloudFront:** not needed now.
- **`next/image`:** plain `<img>` tags are used, so no S3 domain is needed in `next.config.mjs`.
- **Sentry:** removed to keep the project simple.
- **`output: "standalone"`:** not used, so the Docker image is bigger but the setup is simpler.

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
```

---

## Cleanup: remove everything (stop all charges)

Region: `ap-southeast-2`.

1. **Delete the S3 bucket** (the bucket policy goes away with it): S3 → select the bucket → **Empty** → **Delete**. Or:

   ```bash
   aws s3 rm s3://your-bucket-name --recursive
   aws s3 rb s3://your-bucket-name
   ```

2. **Delete the IAM user:** IAM → Users → `next-s3-user` → delete the access key, then delete the user.
3. **Local:** remove secrets from `.env`, then delete the image and containers:

   ```bash
   docker rm -f next-s3-ec2
   docker rmi next-s3-ec2
   ```

4. **Final check:**

   ```bash
   aws s3 ls
   aws iam list-users
   ```

   Then open Billing → Bills and confirm no S3 charges remain.

### Removal checklist

- S3 bucket and its files: manual
- IAM user and access key: manual
- Neon project: manual
- `.env` secrets and Docker image: manual