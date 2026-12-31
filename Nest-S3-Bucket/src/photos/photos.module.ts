import { PhotosController } from "./photos.controller.js";
import { PhotosService } from "./photos.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Photo } from "./photo.entity.js";
import { Module } from "@nestjs/common";

@Module({
    imports: [
        TypeOrmModule.forFeature([Photo]), 
        AuthModule
    ],
    controllers: [PhotosController],
    providers: [PhotosService]
})
export class PhotosModule { };