import { FilesModule } from "./files/files.module.js";
import { ConfigModule } from "@nestjs/config";
import { S3Module } from "./s3/s3.module.js";
import { Module } from "@nestjs/common";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true
    }),
    S3Module,
    FilesModule
  ]
})
export class AppModule { };