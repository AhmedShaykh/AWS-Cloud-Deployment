import { FileInterceptor } from "@nestjs/platform-express";
import { FilesService } from "./files.service.js";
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
    UseInterceptors
} from "@nestjs/common";

@Controller("files")
export class FilesController {

    constructor(private readonly files: FilesService) { };

    @Post()
    @UseInterceptors(
        FileInterceptor("file", {
            storage: memoryStorage(),
            limits: { fileSize: 10 * 1024 * 1024 }
        })
    )
    upload(@UploadedFile() file: Express.Multer.File) {

        if (!file) throw new BadRequestException("File Is Required!");

        return this.files.upload(file);

    };

    @Get()
    list() {

        return this.files.list();

    };

    @Get(":id")
    async get(@Param("id") id: string, @Res() res: Response) {

        const file = await this.files.get(id);

        res.setHeader("Content-Type", file.contentType);

        if (file.contentLength) res.setHeader("Content-Length", file.contentLength);

        file.stream.pipe(res);

    };

    @Delete(":id")
    delete(@Param("id") id: string) {

        return this.files.delete(id);

    };

};