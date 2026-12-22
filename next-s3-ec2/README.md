# AWS Next S3 Neon EC2

Region: `ap-southeast-2` (Sydney) | Database: Neon PostgreSQL (Prisma) | Storage: S3 | Runtime: Node.js 22

Photo manager built with Next.js (JavaScript, App Router). Photos are uploaded to S3 and their details are saved in Neon. The UI has a table view and an e-commerce style grid view, Add and Edit modals, a Delete modal, a detail page for every photo ID and a Light, Dark and System theme. It runs locally, in Docker and (next) on EC2.

This README covers everything up to a working app on your PC. EC2 deployment comes in a separate README (see "Next: EC2").

## Overview

Resources used in this project (S3 in `ap-southeast-2`, always keep the correct Region selected in the console):

- IAM user (access key for the app and the CLI)
- S3 bucket (`photos/` public read)
- Neon project and database (PostgreSQL)

Order of work: configure AWS, create the IAM user, create the S3 bucket, create the Neon database, install the project, run the migration, test locally, build the Docker image. At the end, remove everything (Cleanup).

## Stack

- Next.js 16 (JavaScript, App Router, `cacheComponents` on)
- Prisma 7 with the `pg` driver adapter
- Neon PostgreSQL
- AWS SDK v3 (`@aws-sdk/client-s3`)
- shadcn/ui (Base UI), Tailwind CSS 4, `next-themes`, `lucide-react`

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
3. Permissions: **Attach policies directly** → **Create policy** → JSON tab → paste (replace `BUCKET_NAME`):

   ```json
   {
       "Version": "2012-10-17",
       "Statement": [
           {
               "Effect": "Allow",
               "Action": [
                   "s3:PutObject",
                   "s3:GetObject",
                   "s3:DeleteObject"
               ],
               "Resource": "arn:aws:s3:::BUCKET_NAME/photos/*"
           }
       ]
   }
   ```

4. Policy name: `next-s3-photos-policy`. Create it and attach it to the user.
5. Open the user → **Security credentials** → **Create access key** → use case **Application running outside AWS**.
6. Copy the **Access key ID** and **Secret access key**. They go into `.env` in Step 5. The secret is shown only once.

Note: for learning you can use `AdministratorAccess`, but the limited policy above is better and is all this app needs.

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

## Step 4: Create the Neon database

1. Open the Neon Console → **Create project**.
2. Region: **AWS Asia Pacific (Sydney)**, the closest to your S3 bucket and EC2.
3. Database name: `neondb` (default).
4. Open **Connect** and copy the connection string. It ends with `?sslmode=require`.
5. Keep two strings:
   - **Direct connection** (no `-pooler` in the host): use it for the migration.
   - **Pooled connection** (`-pooler` in the host): good for the running app.
6. Put the direct one in `DATABASE_URL` for now.

---

## Step 5: Install the project and set `.env`

1. Install packages:

   ```bash
   npm i @aws-sdk/client-s3 @prisma/client @prisma/adapter-pg pg dotenv next-themes lucide-react tw-animate-css
   npm i -D prisma
   ```

2. Add the shadcn components:

   ```bash
   npx shadcn@latest add button dropdown-menu table dialog input label sonner
   ```

3. Create `.env` in the project root. **No quotes** around values (Docker `--env-file` keeps quotes as part of the value):

   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require

   AWS_REGION=ap-southeast-2
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   S3_BUCKET_NAME=your-bucket-name
   ```

4. Keep `.env` in `.gitignore`. Never commit it.
5. Write comments on a separate line, never after a value.

Project structure:

```
next-s3-ec2/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── prisma.config.ts
├── Dockerfile
├── .dockerignore
├── .env
└── src/
    ├── lib/
    │   ├── db.js                  Prisma client + pg adapter
    │   └── s3.js                  S3 upload, delete, image validation
    ├── app/
    │   ├── layout.js
    │   ├── page.js                table and grid view
    │   ├── photos/[id]/page.js    detail page
    │   └── api/photos/
    │       ├── route.js           GET all, POST
    │       └── [id]/route.js      GET one, PUT, DELETE
    └── components/
        ├── Themeprovider.jsx
        ├── Modetoggle.jsx
        ├── Header.jsx
        ├── Viewtoggle.jsx
        ├── Phototable.jsx
        ├── Photogrid.jsx
        ├── Photoformmodal.jsx
        ├── Deletephotomodal.jsx
        └── ui/                    shadcn components
```

---

## Step 6: Create the tables in Neon

1. `prisma/schema.prisma` has one model:

   ```prisma
   model photo {
     id        Int      @id @default(autoincrement())
     title     String
     imageUrl  String
     imageKey  String
     createdAt DateTime @default(now())
     updatedAt DateTime @updatedAt
   }
   ```

2. Create the migration and the table:

   ```bash
   npx prisma migrate dev --name init
   ```

3. Generate the client (also runs after every `npm install` through `postinstall`):

   ```bash
   npx prisma generate
   ```

4. Open the Neon Console → **Tables** and check that `photo` exists.
5. Later, for any server or Docker container, apply existing migrations with:

   ```bash
   npx prisma migrate deploy
   ```

---

## Step 7: Run and test locally

1. Start the app:

   ```bash
   npm run dev          # http://localhost:3000
   ```

2. Test in Postman (replace `<url>` with `http://localhost:3000`).
3. `POST <url>/api/photos` – Body, **form-data**: `title` (Text), `image` (File). Expected: status `201` with the photo JSON.
4. Copy `imageUrl` from the response and open it in the browser. The image must load.
5. `GET <url>/api/photos` – list. `GET <url>/api/photos/1` – one photo.
6. `PUT <url>/api/photos/1` – form-data with a new `title` and/or `image`. The old image is deleted from S3.
7. `DELETE <url>/api/photos/1` – the row and the S3 file are removed.
8. Open `http://localhost:3000` and test the UI: add, switch between table and grid, edit, delete, theme toggle, click an ID.

Responses: `400` validation error, `404` photo not found, `500` server error (check the terminal).

---

## Step 8: Build and run with Docker

The `Dockerfile` is only for running the app as a container (local, EC2).

1. Create `.dockerignore` in the project root:

   ```
   node_modules
   .next
   .git
   .env
   .env.*
   .claude
   .cursor
   .agents
   .devin
   Dockerfile
   .dockerignore
   README.md
   npm-debug.log
   ```

2. Build the image:

   ```bash
   docker build -t next-s3-ec2 .
   ```

3. Run it (the `.env` file is read at run time, it is not baked into the image):

   ```bash
   docker run -p 3000:3000 --env-file .env next-s3-ec2
   ```

4. Open `http://localhost:3000`.
5. Run in the background:

   ```bash
   docker run -d -p 3000:3000 --env-file .env --restart unless-stopped --name next-s3-ec2 next-s3-ec2
   ```

6. Useful commands:

   ```bash
   docker ps                    # running containers
   docker logs -f next-s3-ec2   # live logs
   docker stop next-s3-ec2      # stop
   docker rm next-s3-ec2        # remove the container
   ```

How the Dockerfile is written (3 stages):

1. **deps** – copies `package.json`, `package-lock.json`, `prisma/` and `prisma.config.ts`, then runs `npm ci`. `postinstall` runs `prisma generate`, so the Prisma files must be copied before it.
2. **builder** – copies the full source and runs `npm run build`. No secrets are needed to build.
3. **runner** – copies the build output, runs as the non-root `node` user and starts with `npm start` on port `3000`.

Notes:

- The `public/` folder must exist (create an empty one if you do not have it), because the Dockerfile copies it.
- After you change a file, run `docker build` again.
- If you change `.env`, only restart the container. No rebuild is needed.

---

## Next: EC2

EC2 deployment is in the separate EC2 README. Keep these in mind when you get there:

- Open the app through the **load balancer link (DNS name)**, not through the direct public IP or DNS of the instance. Keep the instance security group open only for the load balancer.
- Copy `.env` to the server, build the image and run it with `--env-file .env`.
- Nginx in front of the container: set `client_max_body_size 6m;`, because the Nginx default (1 MB) blocks bigger photos with a `413` error.
- On EC2 you can attach an IAM role with S3 access and remove the AWS keys from `.env`.
- Add the load balancer health check path (for example `/`) in the target group.

---

## Troubleshooting

- `Route segment config "runtime" is not compatible with nextConfig.cacheComponents`: delete the line `export const runtime = "nodejs";` from the API route files.
- `Access Denied` on upload or delete: check the IAM policy Resource (`BUCKET_NAME/photos/*`) and the keys in `.env`.
- Upload works but the image does not open or load (`403`): the bucket policy is missing, or Block Public Access still blocks bucket policies (Step 3).
- `Failed To Create Photo!`: check the terminal logs. Most often wrong `S3_BUCKET_NAME`, wrong `AWS_REGION` or wrong keys.
- `Can't reach database server` or timeout: wrong `DATABASE_URL`. Keep `?sslmode=require`.
- `The table public.photo does not exist`: run `npx prisma migrate dev --name init` (local) or `npx prisma migrate deploy` (server).
- Prisma migrate hangs on the pooled string: use the direct (non-pooled) Neon connection for migrations.
- `Environment variable not found: DATABASE_URL`: `.env` is missing or not in the project root.
- `.env` works locally but not in Docker: remove the quotes around the values.
- `@tailwindcss/turbopack` not found on install: check the package name for your Tailwind version and the `turbopack` rule in `next.config.mjs`.
- `Module not found` after renaming components: file names are case sensitive on Linux and EC2. Make sure the import and the file name match exactly (for example `Phototable`).
- Theme icon shows the wrong icon: use the `Modetoggle.jsx` that reads `theme` from `useTheme()`.
- Large upload fails: the limit is 5 MB in `src/lib/s3.js`. Behind Nginx also raise `client_max_body_size`.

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

2. **Delete the IAM user:** IAM → Users → `next-s3-user` → delete the access key, then delete the user. Delete the policy `next-s3-photos-policy` too.
3. **Delete the Neon project:** Neon Console → Project → **Settings** → **Delete project**.
4. **Local:** remove secrets from `.env`, then delete the image and containers:

   ```bash
   docker rm -f next-s3-ec2
   docker rmi next-s3-ec2
   ```

5. **Final check:**

   ```bash
   aws s3 ls
   aws iam list-users
   ```

   Then open Billing → Bills and confirm no S3 charges remain.

### Removal checklist

- S3 bucket and its files: manual
- IAM user, access key and policy: manual
- Neon project: manual
- `.env` secrets and Docker image: manual