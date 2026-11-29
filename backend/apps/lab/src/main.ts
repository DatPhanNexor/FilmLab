import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { loadServiceConfig } from '@filmlab/configuration';
import { configureStandardHttpApp } from '@filmlab/common';
import { StructuredLogger } from '@filmlab/observability';
import { AppModule } from './app.module';

async function bootstrap() {
  const config = loadServiceConfig('lab', 'LAB_SERVICE_PORT');
  const logger = new StructuredLogger('lab');
  const app = await NestFactory.create(AppModule, { logger: false });
  configureStandardHttpApp(app, config.corsOrigins);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('FilmLab — Lab Service')
    .setDescription('Film Lab discovery, onboarding, services, pricing, staff, and approval')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, doc);

  await app.listen(config.port);
  logger.info('Lab Service started', { port: config.port, mode: config.PERSISTENCE_MODE });
}

bootstrap();
