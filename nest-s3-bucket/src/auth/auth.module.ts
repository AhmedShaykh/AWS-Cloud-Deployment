import { UsersModule } from "../users/users.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { ConfigService } from "@nestjs/config";
import { AuthGuard } from "./auth.guard.js";
import { JwtModule } from "@nestjs/jwt";
import { Module } from "@nestjs/common";

@Module({
    imports: [
        UsersModule,
        JwtModule.registerAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                secret: config.getOrThrow<string>("JWT_SECRET"),
                signOptions: { expiresIn: config.get<string>("JWT_EXPIRES_IN", "7d") as any }
            })
        })
    ],
    controllers: [AuthController],
    providers: [
        AuthService, 
        AuthGuard
    ],
    exports: [
        AuthGuard, 
        JwtModule
    ]
})
export class AuthModule { };