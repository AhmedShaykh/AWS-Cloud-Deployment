import { S3Service } from "../s3/s3.service.js";
import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";

const PREFIX = "files/";

@Injectable()
export class FilesService {

    constructor(private readonly s3: S3Service) { };

    async upload(file: Express.Multer.File) {

        const id = `${randomUUID()}${extname(file.originalname)}`;

        await this.s3.upload(`${PREFIX}${id}`, file.buffer, file.mimetype);

        return { id, name: file.originalname, size: file.size, type: file.mimetype };

    };

    async list() {

        const items = await this.s3.list(PREFIX);

        return items.map((item) => ({
            id: item.key!.slice(PREFIX.length),
            size: item.size,
            lastModified: item.lastModified
        }));

    };

    get(id: string) {

        return this.s3.get(`${PREFIX}${id}`);

    };

    async delete(id: string) {

        await this.s3.delete(`${PREFIX}${id}`);

        return { deleted: id };

    };

};