# AWS Next.js S3 Sentry With CloudFront EC2 Deployment

Region: `ap-southeast-2` (Sydney) | Database: Neon PostgreSQL (Prisma) | Storage: S3 | CDN: CloudFront | Monitoring: Sentry | Runtime: Node.js 22

Photo manager built with Next.js (JavaScript, App Router). Photos are uploaded to S3, served through CloudFront and their details are saved in Neon. The UI has a table view and an e-commerce style grid view, Add and Edit modals, a Delete modal, a detail page for every photo ID and a Light, Dark and System theme. It runs locally, in Docker and (next) on EC2.

This README covers everything up to a working app on your PC. EC2 deployment comes in a separate README (see "Next: EC2").

## Overview

Resources used in this project (S3 in `ap-southeast-2`, always keep the correct Region selected in the console):

- IAM user (access key for the app and the CLI)
- S3 bucket (private, read through CloudFront)
- CloudFront distribution (with AWS WAF)
- Neon project and database (PostgreSQL)
- Sentry project

Order of work: configure AWS, create the IAM user, create the S3 bucket, create the CloudFront distribution, create the Neon database, install the project, run the migration, test locally, build the Docker image. At the end, remove everything (Cleanup).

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

## Cost control

- S3: pay for storage and requests. A few images cost almost nothing.
- CloudFront and WAF: check Billing → Bills, especially for WAF.
- Neon: the free plan is enough for learning. Check your plan limits in the Neon Console.
- Delete test photos you no longer need.
- Set an AWS Budget alert (for example, $5).

## Security reminders

- Never commit `.env` or share the AWS secret key or `SENTRY_AUTH_TOKEN`. If a key leaks, delete it and create a new one.
- `POST`, `PUT` and `DELETE` on `/api/photos` have no login, so anyone who finds the URL can upload or delete photos. Add authentication before production.
- `AdministratorAccess` is for learning only. Limit the IAM user to the bucket's `photos/*` for production.

## What we deliberately did not do

- **Presigned URLs:** images are served with a plain CloudFront link.
- **`next/image`:** plain `<img>` tags are used, so no image domain is needed in `next.config.mjs`.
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

1. **Delete the CloudFront distribution:** CloudFront → select it → **Disable** → wait until deployed → **Delete**.
2. **Delete the WAF web ACL:** AWS WAF → Web ACLs (**Global (CloudFront)**) → delete the one created for this distribution, if it is still there.
3. **Delete the S3 bucket:** S3 → select the bucket → **Empty** → **Delete**. Or:

   ```bash
   aws s3 rm s3://your-bucket-name --recursive
   aws s3 rb s3://your-bucket-name
   ```

4. **Delete the IAM user:** IAM → Users → `next-s3-user` → delete the access key, then delete the user.
5. **Local:** remove secrets from `.env`, then delete the image and containers:

   ```bash
   docker rm -f next-s3-ec2
   docker rmi next-s3-ec2
   ```

6. **Final check:**

   ```bash
   aws s3 ls
   aws cloudfront list-distributions
   aws iam list-users
   ```

   Then open Billing → Bills and confirm no charges remain.

### Removal checklist

- CloudFront distribution and WAF web ACL: manual
- S3 bucket and its files: manual
- IAM user and access key: manual
- Neon and Sentry projects: manual
- `.env` secrets and Docker image: manual