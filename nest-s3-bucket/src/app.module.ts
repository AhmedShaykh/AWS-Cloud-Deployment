import { ConfigModule, ConfigService } from "@nestjs/config";
import { PhotosModule } from "./photos/photos.module.js";
import { FilesModule } from "./files/files.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { S3Module } from "./s3/s3.module.js";
import { Module } from "@nestjs/common";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "mysql",
        host: config.getOrThrow<string>("DB_HOST"),
        port: Number(config.get<string>("DB_PORT", "3306")),
        username: config.getOrThrow<string>("DB_USER"),
        password: config.getOrThrow<string>("DB_PASSWORD"),
        database: config.getOrThrow<string>("DB_NAME"),
        ssl: config.get<string>("DB_SSL") === "true" ? { rejectUnauthorized: false } : undefined,
        synchronize: config.get<string>("DB_SYNC") === "true",
        autoLoadEntities: true
      })
    }),
    S3Module,
    AuthModule,
    FilesModule,
    PhotosModule
  ]
})
export class AppModule { };