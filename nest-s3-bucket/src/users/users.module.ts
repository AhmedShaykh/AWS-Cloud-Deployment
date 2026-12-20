import { UsersService } from "./users.service.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Module } from "@nestjs/common";
import { User } from "./user.entity.js";

@Module({
    imports: [
        TypeOrmModule.forFeature([User])
    ],
    providers: [UsersService],
    exports: [UsersService]
})
export class UsersModule { };