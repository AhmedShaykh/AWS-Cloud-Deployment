# AWS FastAPI Lambda Serverless API with RDS PostgreSQL + CloudWatch

Region: `ap-southeast-2` (Sydney) | Database name: `db` | Engine: PostgreSQL

Order of work: deploy Serverless first, then create RDS, then connect Lambda to RDS, then redeploy.

---

## Step 1: Deploy Serverless first

This confirms that your AWS login, packaging and deployment work before you touch the database.

1. Log in to AWS and confirm you are on the correct account:
   ```
   aws sts get-caller-identity
   ```
2. Create `.env` with a temporary value (you will replace it in Step 4):
   ```
   DATABASE_URL=postgresql+psycopg2://postgres:temp@localhost:5432/db
   ```
   Keep `.env` in `.gitignore`. It must not go into Git or into the Lambda zip.
3. Install dependencies and deploy:
   ```
   uv sync
   make deploy
   ```
4. Copy the API URL printed at the end.

Notes:
- The API will return `Internal Server Error` for now. This is expected, because there is no database yet.
- **`S3 error: Access Denied` on deploy:** log out of AWS, log in again, then run `make deploy` again. If it still fails, check `aws sts get-caller-identity`.
- Use `make offline` for local runs, not `sls offline` (that belongs to the `serverless-offline` plugin, which this project does not use).
- Serverless v4 already includes `serverless-python-requirements`. You can remove the `plugins` section and keep `custom.pythonRequirements`.

---

## Step 2: Create the RDS PostgreSQL database

**AWS Console -> Aurora and RDS -> Databases -> Create database**

### 2.1 Engine and template
- Creation method: **Full configuration** (not Easy create, because Easy create disables Public access)
- Engine: **PostgreSQL**
- Template: **Free tier**
- Availability: **Single-AZ DB instance** (Multi-AZ costs money)

### 2.2 Settings
- DB instance identifier: `fastapi-rds`
- Master username: `postgres`
- Credentials management: **Self managed**
- Master password: letters and numbers only, at least 8 characters. Do not use `@ / ' "` because they break `DATABASE_URL`.
- Extended Support: **do not tick** (it costs money)
- Authentication: Password authentication

### 2.3 Instance and storage
- Class: **Burstable (t classes)**
- Instance type: **db.t4g.micro**
- Storage type: gp2
- Allocated storage: **20 GiB**
- Additional storage configuration: **Storage autoscaling off**

### 2.4 Connectivity
- Compute resource: **Don't connect to an EC2 compute resource**
- VPC: Default VPC
- DB subnet group: default
- **Public access: Yes** (lets you connect from your own machine; Lambda connects through the VPC in Step 5)
- VPC security group: **Create new**, name `fastapi-db`
- Availability Zone: No preference
- RDS Proxy: **do not tick** (it costs money, `NullPool` is enough)
- Certificate authority: default
- Database port: `5432`

### 2.5 Monitoring
- Database Insights: **Standard** (7 days free), do not choose Advanced
- Enhanced Monitoring: off
- Log exports (all three): off

### 2.6 Additional configuration (bottom section)
- **Initial database name: `db`** (if left empty, no database is created)
- Parameter group / Option group: default
- Encryption: on, default key (free)
- Automated backup: on, retention **1 day**
- Backup replication to another Region: **do not tick**
- Auto minor version upgrade: on
- Maintenance window: No preference
- Deletion protection: off

Check **Estimated monthly costs**, then click **Create database**.

### 2.7 After creation (5-10 minutes)
1. Wait until the status is **Available**.
2. Open the database and copy the **Endpoint** from **Connectivity & security**.
3. Note the **VPC ID** on the same page (for example `vpc-0c32da0d8a86b5fdd`). You need it in Step 5.

---

## Step 3: Allow your own IP to reach RDS (local development)

1. EC2 Console -> **Security Groups** -> open `fastapi-db`.
2. **Edit inbound rules** -> **Add rule**:
   - Type: PostgreSQL
   - Port: `5432`
   - Source: **My IP** (`x.x.x.x/32`)
3. Save rules.

Do **not** use `0.0.0.0/0`. Lambda gets its own rule in Step 5. If your home IP changes, update this rule.

---

## Step 4: Set the real `DATABASE_URL` and test locally

RDS only gives you an Endpoint, not a full URL. Build the URL yourself and replace the temporary value in `.env`:

```
DATABASE_URL=postgresql+psycopg2://postgres:PASSWORD@ENDPOINT:5432/db?sslmode=require
```

- `PASSWORD`: your master password
- `ENDPOINT`: the endpoint you copied in Step 2.7

Run locally:

```
make offline     # http://localhost:8000/docs
```

The `tasks` table is created automatically on app start (`initDb()`), so you do not need to create it by hand. If `/docs` works and you can create a task, the database is fine.

---

## Step 5: Connect Lambda to RDS

Without this step, the deployed API returns `Internal Server Error` and CloudWatch shows `timeout expired`, because Lambda is outside the VPC and RDS only allows your IP.

### 5.1 Create a security group for Lambda
1. EC2 Console -> Security Groups -> **Create security group**.
2. Name: `lambda-sg`
3. VPC: the same VPC as RDS (from Step 2.7).
4. Inbound rules: none. Outbound rules: default (all traffic).
5. Create it and note the group ID (`sg-xxxxxxxx`).

You can use the VPC's default security group instead, but every resource in the VPC shares it, so a dedicated `lambda-sg` is better.

### 5.2 Allow Lambda's security group into RDS
1. EC2 Console -> Security Groups -> `fastapi-db` -> **Edit inbound rules**.
2. Keep the existing rule: PostgreSQL, `5432`, your IP `/32`.
3. Add a new rule: PostgreSQL, `5432`, **Source: `lambda-sg`** (pick the security group, not an IP address).
4. Save rules.

Do not attach `fastapi-db` to Lambda. It belongs to RDS only.

### 5.3 Put Lambda in the VPC

**Option A: Permanent, in `serverless.yml` (recommended)**

```yaml
provider:
  vpc:
    securityGroupIds:
      - sg-xxxxxxxx          # lambda-sg
    subnetIds:
      - subnet-aaaaaaaa      # ap-southeast-2a
      - subnet-bbbbbbbb      # ap-southeast-2b
```

- Pick two subnets from two different Availability Zones in the RDS VPC.
- Serverless attaches `AWSLambdaVPCAccessExecutionRole` automatically when it creates the default role. If you use a custom IAM role, attach that managed policy yourself.

**Option B: Quick fix in the Console**

1. Lambda Console (`ap-southeast-2`) -> function `lambda-serverless-fastapi-dev-api`.
2. **Configuration -> Permissions** -> click the role name -> **Add permissions -> Attach policies** -> attach `AWSLambdaVPCAccessExecutionRole`.
3. **Configuration -> VPC -> Edit**:
   - VPC: the RDS VPC
   - Subnets: two from different AZs (`ap-southeast-2a` and `ap-southeast-2b`)
   - Security group: `lambda-sg`
4. Save and wait 1-2 minutes.

Console changes are not saved in `serverless.yml`, so the next `make deploy` can reset them. Use Option A to make them permanent.

---

## Step 6: Redeploy

The real `DATABASE_URL` and the VPC settings both go out with a new deploy:

```
make deploy
```

---

## Step 7: Test

1. Open the API URL at `/` and check the health message.
2. Open `/docs` and try the `/tasks` routes (create, list, update, delete).
3. If something fails: Lambda -> **Monitor -> View CloudWatch logs**.

---

## Step 8: Clean up everything (stop all charges)

`make remove` only deletes the Lambda stack. It does **not** delete RDS or the Serverless S3 bucket. Do these in order. Region for everything: `ap-southeast-2`.

### 8.1 Remove the Lambda stack
```
make remove
```
This removes the Lambda function, API Gateway, IAM role and the CloudFormation stack `lambda-serverless-fastapi-dev`. Check CloudFormation: the stack should be gone.

### 8.2 Delete the RDS database (this is what costs money)
1. RDS Console -> Databases -> select `fastapi-rds` -> **Actions -> Delete**.
2. **Untick** "Create final snapshot".
3. **Untick** "Retain automated backups".
4. Tick the acknowledgement box, type `delete me`, and confirm.

CLI alternative:
```
aws rds delete-db-instance --db-instance-identifier fastapi-rds --skip-final-snapshot --delete-automated-backups --region ap-southeast-2
```

Then check RDS Console -> **Snapshots** (Manual and System tabs) and delete any leftover snapshots, because they are billed for storage.

### 8.3 Delete the Serverless S3 deployment bucket
1. S3 Console -> find the bucket named like `serverless-framework-deployments-ap-southeast-2-xxxxxxxx`.
2. Select it -> **Empty** -> then **Delete**.

CLI alternative:
```
aws s3 rb s3://BUCKET_NAME --force
```

Only delete this bucket if no other Serverless project of yours uses it. It is shared by all Serverless services in the same region, and the next `make deploy` creates it again anyway.

### 8.4 Delete leftover CloudWatch log groups
CloudWatch -> **Log groups**: delete `/aws/lambda/lambda-serverless-fastapi-dev-api` and any `/aws/apigateway/...` or `/aws/rds/...` groups if they still exist. Logs are billed for storage until deleted.

### 8.5 Delete the security groups
Do this after RDS and Lambda are fully deleted (Lambda's network interfaces can take a few minutes to disappear):
1. EC2 -> Security Groups -> delete `fastapi-db` first (it references `lambda-sg`).
2. Then delete `lambda-sg`.

Security groups are free, but this keeps the account clean.

### 8.6 Final check
- Billing -> **Cost Explorer** or **Bills**: confirm no RDS, S3 or CloudWatch charges remain.
- Check other regions too, in case you created something by mistake.
- Next time, start again from Step 1.

---

## Troubleshooting

| Problem | Cause | Fix |
| ------- | ----- | --- |
| `Internal Server Error` and `timeout expired` in logs | Lambda cannot reach RDS | Complete Step 5 (VPC and security group rule), then redeploy |
| `S3 error: Access Denied` on deploy | Wrong or stale AWS session | Log in again, check `aws sts get-caller-identity` |
| `sls offline` does not work | Plugin is not installed | Use `make offline` |
| Connection string errors | Special characters in password | Use letters and numbers only |
| Database `db` not found | Initial database name was left empty | Create `db` manually or recreate RDS |
| Works, then breaks after redeploy | Console VPC settings were reset | Move VPC config into `serverless.yml` (Option A) |

---

## Cost control

- Billing -> **Free Tier**: confirm your account is eligible.
- Without free tier, `db.t4g.micro` costs about 0.029 USD per hour.
- A public IPv4 address may have a separate fee.
- Create a **Budget alert** (for example 5 USD).
- When you are done, **Delete** the database. Stopping it only lasts 7 days, then it starts again automatically.

## What we deliberately did not do

- **RDS Proxy:** paid, and `NullPool` is enough.
- **NAT Gateway:** not needed because Lambda only talks to RDS. (Lambda inside a VPC has no internet access without one.)
- **`0.0.0.0/0` on RDS:** not needed. Use your IP plus the Lambda security group.
- **`.env` inside the deployment package:** it must never be deployed.

## Commands

```
uv sync          # install dependencies
make offline     # run locally
make deploy      # deploy to AWS Lambda
make remove      # remove the Lambda stack (then follow Step 8)
```