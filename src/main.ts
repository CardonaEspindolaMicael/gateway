require('dotenv').config();
import { NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { graphqlUploadExpress } from 'graphql-upload-minimal';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';


const LISTEN_PORT = 4000; // Different port for gateway

async function bootstrap() {
  const opts: NestApplicationOptions = {};
  const app = await NestFactory.create<NestExpressApplication>(AppModule, opts);
  
  app.disable('x-powered-by');
  
  app.enableCors({
    origin: true,
    credentials: true,
  });
  
  app.use(graphqlUploadExpress({ maxFileSize: 1000000, maxFiles: 10 }));
  
  // Helmet with GraphQL-friendly settings
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  
  const port = process.env.PORT || LISTEN_PORT;
  await app.listen(port);
  
  console.log(`🚀 Gateway is running on: http://localhost:${port}/graphql`);
}
bootstrap()