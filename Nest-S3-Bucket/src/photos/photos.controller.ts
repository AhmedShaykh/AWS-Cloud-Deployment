import { CurrentUser, type AuthUser } from "../users/user.decorator.js";
import { FileInterceptor } from "@nestjs/platform-express";
import { PhotosService } from "./photos.service.js";
import { AuthGuard } from "../auth/auth.guard.js";
import type { Response } from "express";
import { memoryStorage } from "multer";
import {
    BadRequestException,
    Controller,
    Delete,
    Get,
    Param,
    Post,
    Res,
    UploadedFile,
    UseGuards,
    UseInterceptors
} from "@nestjs/common";

@Controller("photos")
@UseGuards(AuthGuard)
export class PhotosController {

    constructor(private readonly photos: PhotosService) { };

    @Post()
    @UseInterceptors(
        FileInterceptor("file", {
            storage: memoryStorage(),
            limits: { fileSize: 10 * 1024 * 1024 },
            fileFilter: (_req, file, cb) => {

                if (!file.mimetype.startsWith("image/")) return cb(new BadRequestException("Only Images Are Allowed!"), false);

                cb(null, true);

            }
        })
    )
    upload(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {

        if (!file) throw new BadRequestException("File Is Required!");

        return this.photos.upload(user.id, file);

    };

    @Get()
    list(@CurrentUser() user: AuthUser) {

        return this.photos.list(user.id);

    };

    @Get(":id")
    async get(@CurrentUser() user: AuthUser, @Param("id") id: string, @Res() res: Response) {

        const photo = await this.photos.get(user.id, id);

        res.setHeader("Content-Type", photo.contentType);

        if (photo.contentLength) res.setHeader("Content-Length", photo.contentLength);

        photo.stream.pipe(res);

    };

    @Delete(":id")
    delete(@CurrentUser() user: AuthUser, @Param("id") id: string) {

        return this.photos.delete(user.id, id);

    };

};