import { FilesController } from "./files.controller.js";
import { FilesService } from "./files.service.js";
import { Module } from "@nestjs/common";

@Module({
    controllers: [FilesController],
    providers: [FilesService]
})
export class FilesModule { };