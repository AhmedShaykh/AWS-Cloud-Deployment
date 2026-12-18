# AWS Express Lambda Serverless API with DynamoDB + CloudWatch

Region: `ap-southeast-2` (Sydney) | Database: DynamoDB | Runtime: Node.js 24

Order of work: configure environment, configure AWS, deploy Serverless, verify automatically created resources, test API and monitor CloudWatch.

---

## Step 1: Configure Environment (Local)

1. Create `.env` in the project root:

   ```env
   JWT_SECRET=your-secret-key
   ```

2. Keep `.env` in `.gitignore`. Never commit your JWT secret to Git.

3. Install dependencies:

   ```bash
   yarn install
   ```

---

## Step 2: Configure AWS

1. Configure AWS credentials:

   ```bash
   aws configure
   ```

2. Verify your AWS account:

   ```bash
   aws sts get-caller-identity
   ```

3. Make sure your AWS Region is `ap-southeast-2`.

---

## Step 3: Deploy Serverless

Run:

```bash
yarn deploy
```

After deployment, copy the API URL.

**AWS automatically creates these resources:**

- Lambda Function – Express API
- API Gateway – HTTP API endpoint
- DynamoDB Users Table – User registration and login
- DynamoDB Tasks Table – Task CRUD
- IAM Role – DynamoDB access permissions
- CloudWatch Log Group – Lambda execution logs

Note: Both DynamoDB tables are automatically created through `serverless.yml`. No manual table creation is required.

---

## Step 4: Verify AWS Resources

Open AWS Console and select Region `ap-southeast-2`.

1. **DynamoDB → Tables:** Check `users` and `tasks`.
2. **Lambda → Functions:** Check `lambda-serverless-dynamodb-dev-api`.
3. **API Gateway → APIs:** Check your HTTP API.
4. **CloudWatch → Log groups:** Check Lambda logs.

---

## Step 5: Test API

Use Postman or any API client.

1. `GET /` – Health check.
2. `POST /register` – Register user.
3. `POST /login` – Login and receive JWT.
4. Copy the JWT token.
5. Use this authorization header for task routes:

   ```http
   Authorization: Bearer YOUR_TOKEN
   ```

6. Test task CRUD:

   - `POST /tasks` – Create task
   - `GET /tasks` – Get all user tasks
   - `GET /tasks/:id` – Get single task
   - `PUT /tasks/:id` – Update task
   - `DELETE /tasks/:id` – Delete task

---

## Step 6: CloudWatch Monitoring

1. AWS Console → CloudWatch → Logs → Log groups.
2. Open `/aws/lambda/lambda-serverless-dynamodb-dev-api`.
3. Check Lambda execution logs, errors and API requests.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `AccessDeniedException` | Check Lambda IAM DynamoDB permissions. |
| `ResourceNotFoundException` | Confirm DynamoDB tables exist in `ap-southeast-2`. |
| `Internal Server Error` | Check CloudWatch logs. |
| `Invalid Or Expired Token` | Login again and use a valid JWT. |
| Deployment fails | Verify AWS credentials using `aws sts get-caller-identity`. |

---

## Cost Control

- DynamoDB uses `PAY_PER_REQUEST` billing.
- Lambda has a Free Tier allowance, subject to account eligibility.
- CloudWatch Logs storage and ingestion may incur charges.
- Set an AWS Budget alert (for example, $5).
- When finished, remove the deployed stack:

  ```bash
  yarn remove
  ```

**Note:** This removes the CloudFormation-managed Lambda, API Gateway and DynamoDB resources. Back up any data you need before removing the stack.

---

## Commands

```bash
yarn install    # Install dependencies
yarn offline    # Run locally on port 8000
yarn deploy     # Deploy to AWS Lambda
yarn remove     # Remove AWS resources
```