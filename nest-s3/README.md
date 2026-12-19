# AWS Nest.JS S3 Bucket with Lambda Serverless!

NestJS API for uploading, fetching, replacing and deleting static files in an AWS S3 bucket. No database. Runs locally, in Docker, and on AWS Lambda via the Serverless Framework.

## Endpoints

| Method | Route | Description |
|---|---|---|
| POST | `/api/files` | Upload a file (form-data, key `file`) |
| GET | `/api/files` | List all files |
| GET | `/api/files/:id` | Get one file by id (`uuid.ext`) |
| PUT | `/api/files/:id` | Replace the file stored under this id (form-data, key `file`) |
| DELETE | `/api/files/:id` | Delete a file |

## Tech

NestJS 12 (ESM), AWS SDK v3, Multer, Serverless Framework v4, Node 22.

## Project structure

```
src/
├── main.ts                 # local server (port 8000)
├── lambda.ts               # Lambda entry point
├── app.module.ts
├── s3/                     # global module: S3 client + env, reusable anywhere
│   ├── s3.module.ts
│   └── s3.service.ts
└── files/                  # static upload/get API
    ├── files.module.ts
    ├── files.controller.ts
    └── files.service.ts
serverless.yml
Dockerfile
.dockerignore
.env
```

`S3Module` is `@Global()`, so any future module can inject `S3Service` without importing anything.

---

## 1. Create the S3 bucket

1. AWS Console → **S3** → **Create bucket**.
2. Choose a unique name and region `ap-southeast-2`.
3. Keep **Block all public access** turned ON.
4. Create the bucket.

No bucket policy is needed. Lambda reaches the bucket through its IAM role (step 3).

## 2. IAM user for deploying and local development

1. IAM → Users → Create user.
2. Attach a policy: `AdministratorAccess` for development (use limited permissions in production).
3. Security credentials → Create access key (CLI use).

## 3. Lambda permissions

Handled automatically by `serverless.yml` (`provider.iam.role.statements`). On deploy, Serverless creates a role for the function that allows:

- `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `bucket/*`
- `s3:ListBucket` on the bucket
- CloudWatch Logs

You do not set any access keys on Lambda.

## 4. Environment variables

Create `.env` (never commit it):

```dotenv
AWS_REGION=ap-southeast-2
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_S3_BUCKET=your-bucket-name
```

- Write values without quotes.
- Locally the AWS SDK reads the keys from `.env`.
- On Lambda only `AWS_S3_BUCKET` is passed in (via `serverless.yml`). `AWS_REGION`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are reserved by Lambda and come from the role.
- If your keys start with `ASIA` (temporary SSO keys), also set `AWS_SESSION_TOKEN`. Keys starting with `AKIA` are permanent and need no token.

## 5. Install

```bash
yarn add @aws-sdk/client-s3 @nestjs/config multer @codegenie/serverless-express
yarn add -D @types/multer @types/aws-lambda serverless serverless-offline
```

Yarn Berry: set `nodeLinker: node-modules` in `.yarnrc.yml`. pnpm: add `node-linker=hoisted` to `.npmrc`.

## 6. Key points to remember

- **S3 client:** do not pass `credentials` manually in `S3Client`. Only set `region`. The SDK finds credentials itself (`.env` locally, IAM role on Lambda). Passing only key and secret breaks on Lambda because its keys are temporary and need a session token.
- **Entry points:** `main.ts` calls `app.listen()` and is for local use only. Lambda runs `lambda.ts`, which uses `configure` from `@codegenie/serverless-express`.
- **serverless.yml:** set `build.esbuild: false` (Nest needs decorator metadata), `useDotenv: true`, `serverless-offline` plugin, handler `dist/lambda.handler`, event `httpApi: "*"`, and the IAM statements from step 3.
- **Reserved keys:** never put `AWS_REGION` or AWS keys in the `environment` block of `serverless.yml`.
- **Scripts in package.json:** `dev`, `build`, `offline` (`nest build && sls offline`), `deploy` (`nest build && sls deploy`), `remove` (`sls remove`).

---

## 7. Run

| Where | Command | URL |
|---|---|---|
| Local | `yarn dev` | `http://localhost:8000/api/files` |
| Lambda-like local | `yarn offline` | `http://localhost:3000/api/files` |
| Docker | see section 10 | `http://localhost:8000/api/files` |
| AWS | `yarn deploy` | printed after deploy |

## 8. Deploy to AWS Lambda

```bash
yarn sls login      # once
yarn deploy
```

The endpoint URL is printed at the end:
`https://xxxx.execute-api.ap-southeast-2.amazonaws.com`

Useful commands:

```bash
yarn sls logs -f api -t     # live logs
yarn sls info               # show deployed endpoint and resources
```

## 9. Test with Postman

**Upload:** `POST <url>/api/files` → Body → form-data → key `file` (type File) → pick a file. Response:

```json
{ "id": "3f2a...jpg", "name": "photo.jpg", "size": 12345, "type": "image/jpeg" }
```

**List:** `GET <url>/api/files`

**Get:** `GET <url>/api/files/3f2a...jpg` (the id includes the extension)

**Replace:** `PUT <url>/api/files/3f2a...jpg` → form-data → key `file`

**Delete:** `DELETE <url>/api/files/3f2a...jpg`

## 10. Docker

```bash
docker build -t nest-s3-bucket .
docker run -p 8000:8000 --env-file .env nest-s3-bucket
```

---

## 11. Remove / cleanup (delete everything)

Do this in order when you no longer need the project, so nothing keeps costing money or stays accessible.

### Step 1: Remove the Serverless stack

```bash
yarn run remove
# other stage:
yarn sls remove --stage prod
```

This deletes everything Serverless created:

- Lambda function (`nest-s3-bucket-dev-api`)
- API Gateway HTTP API (the public URL stops working)
- The function's IAM role
- The CloudWatch log group of the function
- The Serverless deployment bucket (it holds deploy artifacts)

### Step 2: Delete things Serverless does NOT remove

**Your S3 file bucket (manual).** Serverless did not create it, so it stays with all uploaded files.

1. S3 → select your bucket → **Empty** (type the confirmation).
2. Then **Delete** the bucket.

Or via CLI:

```bash
aws s3 rm s3://your-bucket-name --recursive
aws s3 rb s3://your-bucket-name
```

**IAM user and access keys (manual).**

1. IAM → Users → open the user → Security credentials → delete the access key.
2. Delete the user.

Also delete the policy if you created a custom one.

**Local files (manual).**

- Delete `.env` or at least remove the keys from it.
- Remove the Docker image if you built it:

```bash
docker rmi nest-s3-bucket
```

### Step 3: Verify nothing is left

```bash
aws cloudformation list-stacks --region ap-southeast-2 --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE
aws lambda list-functions --region ap-southeast-2
aws s3 ls
```

In the console also check:

- CloudFormation: no `nest-s3-bucket-dev` stack
- CloudWatch → Log groups: no leftover `/aws/lambda/nest-s3-bucket-dev-api`
- S3: your file bucket and the Serverless deployment bucket are gone

### Checklist

| What | Removed by |
|---|---|
| Lambda, API Gateway, function role, log group, deployment bucket | `yarn remove` |
| S3 file bucket with uploaded files | Manual (empty, then delete) |
| IAM user and access keys | Manual |
| `.env` and Docker image | Manual |

---

## Troubleshooting

| Error | Cause and fix |
|---|---|
| `500 Internal server error` on Lambda | Check logs: `yarn sls logs -f api --startTime 10m` |
| `InvalidAccessKeyId` on Lambda | `credentials` is hard-coded in `S3Client`. Remove it (see section 6) |
| `InvalidAccessKeyId` locally | Temporary `ASIA` keys expired or missing `AWS_SESSION_TOKEN`. Use permanent `AKIA` keys |
| `Cannot PUT /api/files/...` | The `PUT` route is missing or the wrong method is selected in Postman |
| `Cannot find module` on Lambda | Use `node_modules` linker (yarn `nodeLinker: node-modules`, pnpm `node-linker=hoisted`), reinstall, rebuild, redeploy |
| `This expression is not callable` (serverless-express) | Use `import { configure }` instead of the default import |
| Reserved key error on deploy | Do not put `AWS_REGION` or AWS keys in `serverless.yml` `environment` |
| Upload fails for large files | Lambda and API Gateway accept about 6 MB per request. Use presigned upload URLs for bigger files |
| `yarn remove` fails with bucket not empty | Empty the Serverless deployment bucket in S3, then run `yarn remove` again |

## Adding another API later

`S3Service` is global. Inject it in any service constructor (`private readonly s3: S3Service`). No module import and no extra env setup needed.

## Security notes

- Never commit `.env`.
- Keep the bucket private. Add authentication and a MIME-type allowlist before exposing upload publicly.
- Use limited IAM permissions in production instead of `AdministratorAccess`.