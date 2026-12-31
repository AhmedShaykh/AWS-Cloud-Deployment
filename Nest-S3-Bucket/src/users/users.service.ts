import { InjectRepository } from "@nestjs/typeorm";
import { Injectable } from "@nestjs/common";
import { User } from "./user.entity.js";
import { Repository } from "typeorm";

@Injectable()
export class UsersService {

    constructor(@InjectRepository(User) private readonly users: Repository<User>) { };

    findByEmail(email: string) {

        return this.users.findOne({ where: { email } });

    };

    findByEmailWithPassword(email: string) {

        return this.users
            .createQueryBuilder("user")
            .addSelect("user.password")
            .where("user.email = :email", { email })
            .getOne();

    };

    findById(id: string) {

        return this.users.findOne({ where: { id } });

    };

    create(data: { name: string; email: string; password: string }) {

        return this.users.save(this.users.create(data));

    };

};