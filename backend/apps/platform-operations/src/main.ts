import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadServiceConfig } from '@filmlab/configuration';
import { configureStandardHttpApp } from '@filmlab/common';
import { StructuredLogger } from '@filmlab/observability';
import { AppModule } from './app.module';

async function bootstrap() {
  const config = loadServiceConfig('platform-operations', 'PLATFORM_OPS_SERVICE_PORT');
  const app = await NestFactory.create(AppModule, { logger: false });
  configureStandardHttpApp(app, config.corsOrigins);
  await app.listen(config.port);
  new StructuredLogger('platform-operations').info('Platform Operations Service started', { port: config.port });
}
bootstrap();
