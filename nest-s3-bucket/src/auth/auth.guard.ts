import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

@Injectable()
export class AuthGuard implements CanActivate {

    constructor(private readonly jwt: JwtService) { };

    async canActivate(context: ExecutionContext) {

        const req = context.switchToHttp().getRequest();

        const [type, token] = (req.headers.authorization ?? "").split(" ");

        if (type !== "Bearer" || !token) throw new UnauthorizedException("Token Is Required!");

        try {

            const payload = await this.jwt.verifyAsync(token);

            req.user = { id: payload.sub, email: payload.email };

            return true;

        } catch {

            throw new UnauthorizedException("Invalid Or Expired Token!");

        }

    };

};