import { AppModule } from "./app.module.js";
import { NestFactory } from "@nestjs/core";

async function bootstrap() {

  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: true,
    methods: "GET,HEAD,PUT,POST,DELETE",
    credentials: true
  });

  app.setGlobalPrefix("api");

  const port = 8000;

  await app.listen(port);

};

await bootstrap();