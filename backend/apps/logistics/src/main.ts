import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadServiceConfig } from '@filmlab/configuration';
import { configureStandardHttpApp } from '@filmlab/common';
import { StructuredLogger } from '@filmlab/observability';
import { AppModule } from './app.module';

async function bootstrap() {
  const config = loadServiceConfig('logistics', 'LOGISTICS_SERVICE_PORT');
  const app = await NestFactory.create(AppModule, { logger: false });
  configureStandardHttpApp(app, config.corsOrigins);
  await app.listen(config.port);
  new StructuredLogger('logistics').info('Logistics Service started', { port: config.port });
}
bootstrap();
