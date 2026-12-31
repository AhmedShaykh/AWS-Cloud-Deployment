import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { S3Service } from "../s3/s3.service.js";
import { Photo } from "./photo.entity.js";
import { randomUUID } from "node:crypto";
import { Repository } from "typeorm";
import { extname } from "node:path";

const PREFIX = "photos/";

@Injectable()
export class PhotosService {

    constructor(
        private readonly s3: S3Service,
        @InjectRepository(Photo) private readonly photos: Repository<Photo>
    ) { };

    async upload(userId: string, file: Express.Multer.File) {

        const id = randomUUID();

        const key = `${PREFIX}${userId}/${id}${extname(file.originalname)}`;

        await this.s3.upload(key, file.buffer, file.mimetype);

        const photo = await this.photos.save(
            this.photos.create({
                id,
                userId,
                key,
                name: file.originalname,
                type: file.mimetype,
                size: file.size
            })
        );

        return { 
            id: photo.id, 
            name: photo.name, 
            size: photo.size, 
            type: photo.type, 
            createdAt: photo.createdAt 
        };

    };

    async list(userId: string) {

        const items = await this.photos.find({
            where: { userId },
            order: { createdAt: "DESC" }
        });

        return items.map((item) => ({
            id: item.id,
            name: item.name,
            size: item.size,
            type: item.type,
            createdAt: item.createdAt
        }));

    };

    async get(userId: string, id: string) {

        const photo = await this.find(userId, id);

        return this.s3.get(photo.key);

    };

    async delete(userId: string, id: string) {

        const photo = await this.find(userId, id);

        await this.s3.delete(photo.key);

        await this.photos.remove(photo);

        return { deleted: id };

    };

    private async find(userId: string, id: string) {

        const photo = await this.photos.findOne({ where: { id, userId } });

        if (!photo) throw new NotFoundException("Photo Not Found!");

        return photo;

    };

};