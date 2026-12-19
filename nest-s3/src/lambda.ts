import { configure } from "@codegenie/serverless-express";
import { AppModule } from "./app.module.js";
import { NestFactory } from "@nestjs/core";
import type { Handler } from "aws-lambda";

let server: Handler;

async function bootstrap(): Promise<Handler> {

    const app = await NestFactory.create(AppModule);

    app.enableCors({
        origin: true,
        methods: "GET,HEAD,PUT,POST,DELETE",
        credentials: true
    });

    app.setGlobalPrefix("api");

    await app.init();

    return configure({ app: app.getHttpAdapter().getInstance() });

};

export const handler: Handler = async (event, context, callback) => {

    server = server ?? (await bootstrap());

    return server(event, context, callback);

};