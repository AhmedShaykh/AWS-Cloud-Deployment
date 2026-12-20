# AWS NestJS S3 + RDS MySQL Lambda Serverless API

Region: `ap-southeast-2` (Sydney) | Database: RDS MySQL (TypeORM) | Storage: S3 | Runtime: Node.js 22

NestJS API with user register/login (JWT), a public static files API and a private photo API (each photo belongs to a user). Files and photos are stored in S3, users and photo details in RDS MySQL. It runs locally, in Docker, on EC2 and on AWS Lambda through the Serverless Framework.

## Overview

Resources used in this project (all in `ap-southeast-2`, always keep the correct Region selected in the console):

- IAM user (access key for the CLI)
- S3 bucket (`files/` public, `photos/` private)
- Lambda function + HTTP API (created by Serverless)
- RDS MySQL `nest-s3-bucket-db` with database `nestdb`
- Security groups `nest-s3-bucket-db-sg` and `lambda-sg`
- S3 Gateway endpoint `s3-endpoint`

Order of work: configure AWS, create S3 bucket, deploy Serverless first, then create RDS, allow your IP, test locally, connect Lambda to RDS, redeploy, verify, test and monitor CloudWatch. At the end, remove everything (Step 12).

## Endpoints

- `POST /api/register`, `POST /api/login` – Auth (public)
- `POST /api/files`, `GET /api/files`, `GET /api/files/:id`, `PUT /api/files/:id`, `DELETE /api/files/:id` – Files (public, no token)
- `POST /api/photos`, `GET /api/photos`, `GET /api/photos/:id`, `DELETE /api/photos/:id` – Photos (needs JWT, `userId` comes from the token)

The actual photo file is stored in S3 (`photos/{userId}/{id}.ext`). Only the details are saved in RDS MySQL (`id`, `userId`, `name`, `key`, `type`, `size`).

Register body uses `name`, `email` and `password` (not `fullname`). In Postman use Body, raw, JSON.

---

## Step 1: Configure AWS

1. Configure credentials (IAM user access key):

   ```bash
   aws configure
   ```

2. Verify your AWS account:

   ```bash
   aws sts get-caller-identity
   ```

3. Make sure your Region is `ap-southeast-2`.
4. For learning, `AdministratorAccess` on the IAM user is fine. Use a limited policy in production.

---

## Step 2: Create the S3 bucket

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
               "Sid": "PublicReadFilesOnly",
               "Effect": "Allow",
               "Principal": "*",
               "Action": "s3:GetObject",
               "Resource": "arn:aws:s3:::BUCKET_NAME/files/*"
           }
       ]
   }
   ```

Note:

- `files/` is public (direct link: `https://BUCKET_NAME.s3.ap-southeast-2.amazonaws.com/files/ID`).
- `photos/` is private. Photos are only served through `GET /api/photos/:id` (with a token).
- Always write `/files/*` in Resource. If you write `/*`, photos become public too.
- `POST`, `PUT` and `DELETE` on `/api/files` are open without a token, so anyone can upload or delete files. Add a guard before production.

---

## Step 3: Deploy Serverless first

This confirms that your AWS login, packaging and deployment work before you touch the database.

1. Create `.env` in the project root with **temporary** DB values (you will replace them in Step 6). No quotes around values:

   ```env
   AWS_REGION=ap-southeast-2
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   AWS_S3_BUCKET=your-bucket-name

   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=admin
   DB_PASSWORD=temp
   DB_NAME=nestdb
   DB_SSL=true
   # true for local, false for deployment
   DB_SYNC=false

   JWT_SECRET=your-long-random-secret
   JWT_EXPIRES_IN=7d
   ```

2. Generate a strong `JWT_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Keep `.env` in `.gitignore`. Never commit it.
4. Install dependencies and deploy:

   ```bash
   yarn install
   yarn sls login      # once
   yarn deploy
   ```

5. After deployment, copy the API URL (`https://xxxx.execute-api.ap-southeast-2.amazonaws.com`).

**AWS automatically creates these resources:**

- Lambda Function – NestJS API
- API Gateway – HTTP API endpoint
- IAM Role – S3 access permissions and logs
- CloudWatch Log Group – Lambda execution logs
- Serverless deployment bucket – deploy artifacts

Notes:

- The API will return `Internal Server Error` for now. This is expected, because there is no database yet.
- All variables (`AWS_S3_BUCKET`, `DB_*`, `JWT_*`) must be present in `.env` for deploy, otherwise `serverless.yml` throws an error.
- Always write comments on a separate line in `.env`. Do not write `DB_SYNC=true # comment` on one line, because Docker `--env-file` treats the comment as part of the value.
- Never share `JWT_SECRET` or paste it in a chat. If it leaks, generate a new one and redeploy.
- **`S3 error: Access Denied` on deploy:** log out of AWS, log in again, then run `yarn deploy` again. If it still fails, check `aws sts get-caller-identity`.
- RDS, the S3 file bucket, the security groups and the S3 endpoint are **not** created by Serverless. You create them manually.

---

## Step 4: Create the RDS MySQL database

**AWS Console → Aurora and RDS → Databases → Create database**

### 4.1 Engine and template
- Creation method: **Full configuration** (not Easy create, because Easy create disables Public access)
- Engine: **MySQL**
- Engine version: default 8.x version
- Template: **Free tier** (if Free tier is not shown, choose **Dev/Test**)
- Availability: **Single-AZ DB instance** (Multi-AZ costs money)

### 4.2 Settings
- DB instance identifier: `nest-s3-bucket-db`
- Master username: `admin`
- Credentials management: **Self managed**
- Master password: letters and numbers only, at least 8 characters. Save it, because it goes into `DB_PASSWORD`.
- Extended Support: **do not tick** (it costs money)
- Database authentication: **Password authentication**

### 4.3 Instance and storage
- Class: **Burstable (t classes)**
- Instance type: **db.t4g.micro**
- Storage type: gp2
- Allocated storage: **20 GiB**
- Additional storage configuration: **Storage autoscaling off**

### 4.4 Connectivity
- Compute resource: **Don't connect to an EC2 compute resource**
- Network type: **IPv4**
- VPC: Default VPC
- DB subnet group: default
- **Public access: Yes** (lets you connect from your own PC; Lambda connects through the VPC in Step 7)
- VPC security group: **Create new**, name `nest-s3-bucket-db-sg`
- Availability Zone: No preference
- RDS Proxy: **do not tick** (it costs money)
- Certificate authority: default
- Database port: `3306`

### 4.5 Monitoring
- Database Insights: **Standard** (7 days free), do not choose Advanced
- Enhanced Monitoring: off
- Log exports (Audit, Error, General, Slow query): all off

### 4.6 Additional configuration (bottom section)
- **Initial database name: `nestdb`** (if left empty, no database is created)
- DB parameter group: default (`default.mysql8.0`)
- Option group: default (`default:mysql-8-0`)
- Encryption: on, default key (free)
- Automated backup: on, retention **1 day**
- Backup window: No preference
- Backup replication to another Region: **do not tick**
- Auto minor version upgrade: on
- Maintenance window: No preference
- Deletion protection: off

Check **Estimated monthly costs**, then click **Create database**.

### 4.7 After creation (5-10 minutes)
1. Wait until the status is **Available**.
2. Open the database and copy the **Endpoint** from **Connectivity & security**. It goes into `DB_HOST` (the full endpoint, not the DB instance ID, without `http://` and without the port). Example: `nest-s3-bucket-db.xxxx.ap-southeast-2.rds.amazonaws.com`
3. `DB_NAME` takes the initial database name: `nestdb`.
4. Note the **VPC ID** on the same page (for example `vpc-0c32da0d8a86b5fdd`). You need it in Step 7.

---

## Step 5: Allow your own IP to reach RDS (local development)

1. EC2 Console → **Security Groups** → open `nest-s3-bucket-db-sg`.
2. **Edit inbound rules** → **Add rule**: Type `MYSQL/Aurora`, port `3306`, Source **My IP**.
3. Save rules.

Do **not** use `0.0.0.0/0`. Lambda gets its own rule in Step 7. If your IP changes, update this rule.

---

## Step 6: Set the real DB values and test locally

1. Replace the temporary DB values in `.env`:

   ```env
   DB_HOST=your-rds-endpoint
   DB_PORT=3306
   DB_USER=admin
   DB_PASSWORD=your-db-password
   DB_NAME=nestdb
   DB_SSL=true
   # true for local, false for deployment
   DB_SYNC=true
   ```

2. Run locally:

   ```bash
   yarn dev          # http://localhost:8000/api
   ```

3. On first start TypeORM creates the `users` and `photos` tables automatically (`DB_SYNC=true`). No manual table creation needed.
4. Test `POST /api/register`. If it works, the database is fine.
5. Stop the app and set `DB_SYNC=false` in `.env` **before redeploying**.

`DB_SYNC=false` means TypeORM does not create or change tables when the app starts. The tables already exist in RDS, so keep it `false` on deploy.

---

## Step 7: Connect Lambda to RDS

Without this step the deployed API returns `Service Unavailable` or `Internal Server Error` and CloudWatch shows a timeout, because Lambda is outside the VPC and RDS allows only your IP.

### 7.1 Create a security group for Lambda
1. EC2 Console → Security Groups → **Create security group**.
2. Name: `lambda-sg`, VPC: the same VPC as RDS (from Step 4.7).
3. Inbound rules: none. Outbound rules: default.
4. Create it and note the group ID (`sg-` followed by 17 characters).

### 7.2 Allow `lambda-sg` into RDS
1. Security Groups → `nest-s3-bucket-db-sg` → **Edit inbound rules**.
2. Keep your IP rule. Add a new rule: `MYSQL/Aurora`, `3306`, **Source: `lambda-sg`** (select the security group, not an IP).
3. Save rules.

### 7.3 Create an S3 Gateway endpoint (required)
Lambda inside a VPC has no internet access, and this app also uses S3. So you need the free S3 Gateway endpoint.

1. In the AWS Console search bar type `VPC` and open **VPC** (region `ap-southeast-2`).
2. Scroll down the left menu. Under **Security**, in **PrivateLink and Lattice**, click **Endpoints**. (If you cannot see it, type `VPC endpoints` in the search bar.)
3. Click **Create endpoint**.
4. Name tag: `s3-endpoint`.
5. Type: **AWS services** (already selected).
6. In the Services search box paste: `com.amazonaws.ap-southeast-2.s3`
7. Select the service with **Type = Gateway**. Do not pick the **Interface** one or the `s3files` one.
8. Under Network settings, **VPC**: the same VPC as RDS.
9. A **Route tables** list will appear. Tick your route table.
10. Policy: keep `Full access`.
11. Click **Create endpoint**.
12. Check that the status is **Available** in the Endpoints list.

### 7.4 Put Lambda in the VPC (`serverless.yml`)
Add under `provider`:

```yaml
provider:
  vpc:
    securityGroupIds:
      - sg-your-lambda-sg-id
    subnetIds:
      - subnet-first-id
      - subnet-second-id
```

Serverless adds `AWSLambdaVPCAccessExecutionRole` automatically.

### 7.5 Find the real IDs
- **Security group ID:** EC2 → Security Groups → `lambda-sg` → copy **Security group ID**.
- **Subnet IDs:** VPC → Subnets. Pick two subnets of the RDS VPC in **different Availability Zones** (for example `ap-southeast-2a` and `ap-southeast-2b`) and copy their **Subnet ID**.
- **Region:** `provider.region` must be `ap-southeast-2`, the same Region as RDS.
- No placeholders may remain (`sg-xxxxxxxx`, `subnet-aaaaaaaa`). Otherwise deploy fails with `InvalidGroupId.Malformed`.
- Check the IDs on Windows (`grep` does not work in Command Prompt):

  ```bat
  findstr /n sg- serverless.yml
  findstr /n subnet- serverless.yml
  ```

---

## serverless.yml checklist

- `org`, `service: nest-s3-bucket`, `frameworkVersion: "4"`, `useDotenv: true`
- `build.esbuild: false` (Nest needs decorator metadata)
- `provider`: runtime `nodejs22.x`, architecture `arm64`, region `ap-southeast-2`, memory 512, timeout 29
- `provider.vpc`: real security group ID and two subnet IDs
- `provider.environment`: `AWS_S3_BUCKET`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `DB_SYNC`, `JWT_SECRET`, `JWT_EXPIRES_IN`
- Never put `AWS_REGION` or AWS keys in `environment` (reserved by Lambda).
- `provider.iam` statements: CloudWatch logs, `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `bucket/*`, and `s3:ListBucket` on the bucket.
- `functions.api.handler: dist/lambda.handler` with an `httpApi` event for all routes.

---

## Step 8: Redeploy

The real DB values and the VPC settings both go out with a new deploy. Make sure `DB_SYNC=false` in `.env`, then run:

```bash
yarn deploy
```

If you still get an error, check the logs:

```bash
yarn sls logs -f api --startTime 10m
```

---

## Step 9: Verify AWS resources

Open AWS Console and select Region `ap-southeast-2`.

1. **RDS → Databases:** `nest-s3-bucket-db` is Available.
2. **Lambda → Functions:** check `nest-s3-bucket-dev-api` (VPC tab shows `lambda-sg`).
3. **API Gateway → APIs:** check your HTTP API.
4. **S3:** check your file bucket.
5. **VPC → Endpoints:** `s3-endpoint` is Available.
6. **CloudWatch → Log groups:** check Lambda logs.

---

## Step 10: Test API

Use Postman. Replace `<url>` with `http://localhost:8000` or your API URL.

1. `POST <url>/api/register` – Body, raw, JSON: `{ "name": "Ahmed", "email": "ahmed@example.com", "password": "123456" }`
2. Expected result: status `201` with `token` and `user`.
3. `POST <url>/api/login` – Body, raw, JSON: `{ "email": "ahmed@example.com", "password": "123456" }`
4. Copy the `token` from the response.
5. Use this header for photo routes:

   ```http
   Authorization: Bearer YOUR_TOKEN
   ```

6. Test photo routes:

   - `POST /api/photos` – form-data, key `file` (type File, image only)
   - `GET /api/photos` – list my photos
   - `GET /api/photos/:id` – get one photo
   - `DELETE /api/photos/:id` – delete a photo

7. Test files routes (no token needed): `POST /api/files` (form-data, key `file`), `GET /api/files`, `GET /api/files/:id`, `PUT /api/files/:id`, `DELETE /api/files/:id`.

Responses: `400` validation error, `401` wrong or missing token, `404` photo not found, `409` email already registered.

---

## Step 11: CloudWatch monitoring

1. AWS Console → CloudWatch → Logs → Log groups.
2. Open `/aws/lambda/nest-s3-bucket-dev-api`.
3. Check Lambda execution logs, errors and API requests.
4. Or from terminal: `yarn sls logs -f api -t`

---

## Docker

The Dockerfile is only for running the app as a container (local, EC2). `sls deploy` does not use it.

```bash
docker build -t nest-s3-bucket .
docker run -p 8000:8000 --env-file .env nest-s3-bucket
```

Run on EC2:

1. Install Docker on EC2 and attach an IAM role with S3 access (then do not put AWS keys in `.env`).
2. Copy the project and `.env`, build the image.
3. Run:

   ```bash
   docker run -d -p 8000:8000 --env-file .env --restart unless-stopped nest-s3-bucket
   ```

4. Open port `8000` in the EC2 security group.
5. In `nest-s3-bucket-db-sg` allow port `3306` from the EC2 security group.

---

## Troubleshooting

- `Internal Server Error` right after Step 3: expected, there is no database yet.
- `Service Unavailable` or `Internal Server Error` with timeout in logs: Lambda cannot reach RDS. Complete Step 7 (7.1 to 7.5), then redeploy (Step 8).
- `InvalidGroupId.Malformed` on deploy: `serverless.yml` still has a placeholder like `sg-xxxxxxxx`. Put the real IDs (Step 7.5).
- `Cannot read properties of undefined (reading 'toLowerCase')` on register: the body fields did not reach the DTO. Send Body as raw JSON with `name`, `email`, `password` (not `fullname`), and make sure the DTO is imported normally (not with `import type`) so `ValidationPipe` works.
- S3 upload hangs or times out on Lambda: S3 Gateway endpoint is missing (Step 7.3).
- `ER_ACCESS_DENIED_ERROR`: wrong `DB_USER` or `DB_PASSWORD`.
- `Unknown database`: initial database `nestdb` was not created. Create it or recreate RDS.
- `Table doesn't exist`: run locally once with `DB_SYNC=true` (Step 6).
- `self-signed certificate in certificate chain`: check `DB_SSL` and the `ssl` option in `app.module.ts`.
- `Invalid Or Expired Token`: login again and use a valid JWT.
- `S3 error: Access Denied` on deploy: log in again and check `aws sts get-caller-identity`.
- Large upload fails: Lambda and API Gateway accept about 6 MB per request.
- Old behavior after redeploy: delete the old build and deploy again (`rmdir /s /q dist`, then `yarn deploy`).
- Works, then breaks after redeploy: make sure the VPC config is in `serverless.yml` (Step 7.4), not only in the console.

---

## Cost control

- RDS costs per hour while it exists. Free tier depends on account eligibility.
- Stopping RDS only lasts 7 days, then it starts again automatically. **Delete** it when finished.
- Lambda has a Free Tier allowance. CloudWatch Logs and S3 storage may incur charges.
- Set an AWS Budget alert (for example, $5).

## Security reminders

- Never share `JWT_SECRET`. If it was pasted anywhere, generate a new one and redeploy.
- `POST`, `PUT` and `DELETE` on `/api/files` have no token. Add a guard before production.
- RDS Public access is for development only. Use a private VPC setup in production.
- Keep the bucket policy limited to `files/*`.

## What we deliberately did not do

- **RDS Proxy:** paid, not needed for this size.
- **NAT Gateway:** paid, replaced by the free S3 Gateway endpoint.
- **`0.0.0.0/0` on RDS:** not needed. Use your IP plus `lambda-sg`.
- **`DB_SYNC=true` on deploy:** only for the first local run.
- **CloudFront:** not needed now. The `files/` public policy is enough.

## Commands

```bash
yarn install    # Install dependencies
yarn dev        # Run locally on port 8000
yarn offline    # Run Lambda-like locally on port 3000
yarn deploy     # Build and deploy to AWS Lambda
yarn run remove     # Remove Serverless-created AWS resources
```

---

## Step 12: Remove everything from AWS (stop all charges)

`yarn run remove` only deletes the Serverless stack. It does **not** delete RDS or your S3 file bucket. Do these in order. Region: `ap-southeast-2`.

1. **Remove the Serverless stack** (Lambda function, HTTP API, function IAM role, function log group):

   ```bash
   yarn run remove
   ```

2. **Delete RDS (this costs money):**
   - RDS Console → Databases → `nest-s3-bucket-db` → **Actions → Delete**
   - **Untick** "Create final snapshot" and **untick** "Retain automated backups"
   - Type `delete me` and confirm
   - Check **Snapshots** (Manual and System) and delete leftovers

3. **Delete your S3 file bucket** (the bucket policy goes away with it): S3 → select bucket → **Empty** → **Delete**. Or:

   ```bash
   aws s3 rm s3://your-bucket-name --recursive
   aws s3 rb s3://your-bucket-name
   ```

4. **Delete the S3 Gateway endpoint:** VPC Console → Endpoints → select `s3-endpoint` → **Actions → Delete VPC endpoints**.

5. **Delete leftover CloudWatch log groups:** `/aws/lambda/nest-s3-bucket-dev-api`.

6. **Delete the security groups** (after RDS and Lambda are fully gone, Lambda network interfaces can take a few minutes to disappear): first `nest-s3-bucket-db-sg`, then `lambda-sg`.

7. **Serverless deployment bucket** (`serverless-framework-deployments-ap-southeast-2-...`): delete it only if no other Serverless project of yours uses it. It is shared by all Serverless services in the same Region.

8. **IAM:** delete the access key and the IAM user if you no longer need them.

9. **Local:** remove secrets from `.env` and delete the image: `docker rmi nest-s3-bucket`.

10. **Final check:**

    ```bash
    aws cloudformation list-stacks --region ap-southeast-2 --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE
    aws lambda list-functions --region ap-southeast-2
    aws rds describe-db-instances --region ap-southeast-2
    aws s3 ls
    ```

    Then open Billing → Bills and confirm no RDS, S3 or CloudWatch charges remain.

### Removal checklist

- Lambda, HTTP API, function role, function log group: `yarn run remove`
- RDS MySQL and its snapshots: manual
- S3 file bucket and its files: manual
- S3 Gateway endpoint `s3-endpoint`: manual
- Security groups `nest-s3-bucket-db-sg` and `lambda-sg`: manual
- Serverless deployment bucket: manual (only if not shared)
- IAM user and access key: manual
- `.env` secrets and Docker image: manual