import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";

export class RegisterDTO {

    @IsString()
    @MinLength(2)
    @MaxLength(100)
    name!: string;

    @IsEmail()
    email!: string;

    @IsString()
    @MinLength(6)
    @MaxLength(72)
    password!: string;

};

export class LoginDTO {

    @IsEmail()
    email!: string;

    @IsString()
    password!: string;

};