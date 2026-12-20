import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { UsersService } from "../users/users.service.js";
import { RegisterDTO, LoginDTO } from "./auth.dto.js";
import { JwtService } from "@nestjs/jwt";
import bcrypt from "bcryptjs";

@Injectable()
export class AuthService {

    constructor(
        private readonly users: UsersService,
        private readonly jwt: JwtService
    ) { };

    async register(dto: RegisterDTO) {

        const email = dto.email.toLowerCase();

        const exists = await this.users.findByEmail(email);

        if (exists) throw new ConflictException("Email Already Registered!");

        const password = await bcrypt.hash(dto.password, 10);

        const user = await this.users.create({ name: dto.name, email, password });

        return this.response(user.id, user.name, user.email);

    };

    async login(dto: LoginDTO) {

        const user = await this.users.findByEmailWithPassword(dto.email.toLowerCase());

        if (!user) throw new UnauthorizedException("Invalid Email Or Password!");

        const match = await bcrypt.compare(dto.password, user.password);

        if (!match) throw new UnauthorizedException("Invalid Email Or Password!");

        return this.response(user.id, user.name, user.email);

    };

    private async response(id: string, name: string, email: string) {

        const token = await this.jwt.signAsync({ sub: id, email });

        return { token, user: { id, name, email } };

    };

};