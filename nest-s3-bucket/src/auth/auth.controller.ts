import { Body, Controller, Post } from "@nestjs/common";
import { RegisterDTO, LoginDTO } from "./auth.dto.js";
import { AuthService } from "./auth.service.js";

@Controller()
export class AuthController {

    constructor(private readonly auth: AuthService) { };

    @Post("register")
    register(@Body() dto: RegisterDTO) {

        return this.auth.register(dto);

    };

    @Post("login")
    login(@Body() dto: LoginDTO) {

        return this.auth.login(dto);

    };

};