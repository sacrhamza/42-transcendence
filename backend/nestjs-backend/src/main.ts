import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import cookieParser from 'cookie-parser';

import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
// import { resolve } from 'node:path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  // Parse incoming cookies
  app.use(cookieParser());
  // use enabelcors
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'https://localhost:8000', // just this url enable to reed my respons
    credentials: true,
  });

  // app.useStaticAssets(resolve(process.env.UPLOAD_DIR || './uploads'), {
  //   prefix: '/uploads',
  // });
  
  // for test our apis with simple interface
  const swagger = new DocumentBuilder().setVersion('1.0').build();
  const documentation = SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup('swagger', app, documentation);

  await app.listen(process.env.NESTJS_PORT ?? 3000);
}
void bootstrap();
