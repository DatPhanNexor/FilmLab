import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { loadServiceConfig } from '@filmlab/configuration';
import { configureStandardHttpApp } from '@filmlab/common';
import { StructuredLogger } from '@filmlab/observability';
import { AppModule } from './app.module';

async function bootstrap() {
  const config = loadServiceConfig('ai', 'AI_SERVICE_PORT');
  const app = await NestFactory.create(AppModule, { logger: false });
  configureStandardHttpApp(app, config.corsOrigins);
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('FilmLab — AI Service (5 Research Modules)').setVersion('1.0').addBearerAuth().build()));
  await app.listen(config.port);
  new StructuredLogger('ai').info('AI Service started', { port: config.port });
}
bootstrap();
