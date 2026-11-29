import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { loadServiceConfig } from '@filmlab/configuration';
import { configureStandardHttpApp } from '@filmlab/common';
import { StructuredLogger } from '@filmlab/observability';
import { AppModule } from './app.module';

async function bootstrap() {
  const config = loadServiceConfig('workflow', 'WORKFLOW_SERVICE_PORT');
  const logger = new StructuredLogger('workflow');
  const app = await NestFactory.create(AppModule, { logger: false });
  configureStandardHttpApp(app, config.corsOrigins);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('FilmLab — Workflow Service')
    .setDescription('Per-roll darkroom film processing workflow and 8-stage timeline')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, doc);

  await app.listen(config.port);
  logger.info('Workflow Service started', { port: config.port, mode: config.PERSISTENCE_MODE });
}

bootstrap();
