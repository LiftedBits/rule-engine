/**
 * Express application setup
 * Requirements: 5.1
 */

import express, { Application } from 'express';
import { requestLogger, errorHandler, notFoundHandler } from './middleware';
import { createRulesRouter } from './routes/rules';
import { createSchemasRouter } from './routes/schemas';
import { createModifiersRouter } from './routes/modifiers';
import { createExecutionsRouter } from './routes/executions';
import { RuleRepository } from '../db/RuleRepository';
import { ExecutionRunRepository } from '../db/ExecutionRunRepository';
import { SchemaRepository } from '../db/SchemaRepository';
import { CacheService } from '../cache/CacheService';
import { RuleExecutor } from '../executor/RuleExecutor';

/**
 * Dependencies for the API
 */
export interface ApiDependencies {
  ruleRepository: RuleRepository;
  executionRunRepository: ExecutionRunRepository;
  schemaRepository: SchemaRepository;
  cacheService: CacheService;
  ruleExecutor: RuleExecutor;
}

/**
 * Creates and configures the Express application
 */
export function createApp(deps: ApiDependencies): Application {
  const app = express();

  // Body parsing middleware
  app.use(express.json());

  // Request logging
  app.use(requestLogger);

  // API routes
  app.use('/api/rules', createRulesRouter(deps));
  app.use('/api/schemas', createSchemasRouter(deps));
  app.use('/api/modifiers', createModifiersRouter());
  app.use('/api/executions', createExecutionsRouter(deps));

  // Not found handler
  app.use(notFoundHandler);

  // Error handling (must be last)
  app.use(errorHandler);

  return app;
}

/**
 * Creates default dependencies for the API
 */
export function createDefaultDependencies(): ApiDependencies {
  const ruleRepository = new RuleRepository();
  const executionRunRepository = new ExecutionRunRepository();
  const schemaRepository = new SchemaRepository();
  const cacheService = new CacheService();
  const ruleExecutor = new RuleExecutor(cacheService, ruleRepository, executionRunRepository);

  return {
    ruleRepository,
    executionRunRepository,
    schemaRepository,
    cacheService,
    ruleExecutor,
  };
}
