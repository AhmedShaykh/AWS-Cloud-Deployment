import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Readable } from "node:stream";
import {
    DeleteObjectCommand,
    GetObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client
} from "@aws-sdk/client-s3";

@Injectable()
export class S3Service {

    private readonly client: S3Client;

    private readonly bucket: string;

    constructor(config: ConfigService) {

        this.bucket = config.getOrThrow<string>("AWS_S3_BUCKET");

        this.client = new S3Client({
            region: config.get<string>("AWS_REGION", "ap-southeast-2")
        });

    };

    async upload(key: string, body: Buffer, contentType: string) {

        await this.client.send(
            new PutObjectCommand({
                Bucket: this.bucket,
                Key: key,
                Body: body,
                ContentType: contentType
            })
        );

        return key;

    };

    async get(key: string) {

        try {

            const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));

            return {
                stream: res.Body as Readable,
                contentType: res.ContentType ?? "application/octet-stream",
                contentLength: res.ContentLength
            };

        } catch (error: any) {

            if (error.name === "NoSuchKey") throw new NotFoundException("File Not Found!");

            throw error;

        }

    };

    async list(prefix?: string) {

        const res = await this.client.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix }));

        return (res.Contents ?? []).map((item) => ({
            key: item.Key,
            size: item.Size,
            lastModified: item.LastModified
        }));

    };

    async delete(key: string) {

        await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));

    };

};