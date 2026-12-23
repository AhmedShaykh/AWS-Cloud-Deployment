import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import crypto from "crypto";

const region = process.env.AWS_REGION;

const bucket = process.env.S3_BUCKET_NAME;

const cloudfront = process.env.CLOUDFRONT_DOMAIN;

const s3 = new S3Client({
  region,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export const MAX_SIZE = 5 * 1024 * 1024;

export async function uploadToS3(file) {

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();

  const key = `photos/${crypto.randomUUID()}.${ext}`;

  const body = Buffer.from(await file.arrayBuffer());

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: file.type
    })
  );

  const s3Url = `https://${bucket}.s3.${region}.amazonaws.com/${key}`; // S3 Direct URL

  const cloudfrontUrl = cloudfront ? `https://${cloudfront}/${key}` : null; // CloudFront URL

  return {
    key,
    url: cloudfrontUrl || s3Url
  };

};

export async function deleteFromS3(key) {

  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));

};

export function validateImage(file) {

  if (!file || typeof file === "string" || !file.size) return "Image File Is Required!";

  if (!ALLOWED_TYPES.includes(file.type)) return "Only Jpg, Png, Webp and Gif Are Allowed";

  if (file.size > MAX_SIZE) return "Image Must Be Smaller Than 5MB!";

  return null;

};