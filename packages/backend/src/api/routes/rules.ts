/**
 * Rules API routes
 * Requirements: 5.1, 5.2, 5.3, 6.3, 8.1, 8.2
 */

import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { RuleConfiguration, ErrorResponse } from '@rule-engine/shared';
import { ApiDependencies } from '../app';

/**
 * Creates the rules router with all rule-related endpoints
 */
export function createRulesRouter(deps: ApiDependencies): Router {
  const router = Router();
  const { ruleRepository, executionRunRepository, cacheService, ruleExecutor } = deps;

  /**
   * POST /api/rules - Create new rule configuration
   * Requirements: 8.1
   */
  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body;

      // Validate required fields
      if (!body.name) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing required field: name',
          },
        };
        return res.status(400).json(errorResponse);
      }

      const config: RuleConfiguration = {
        id: body.id || uuidv4(),
        name: body.name,
        version: body.version || 1,
        rootNodeId: body.rootNodeId || '',
        nodes: body.nodes || {},
        schemas: body.schemas || {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const saved = await ruleRepository.saveConfiguration(config);
      res.status(201).json(saved);
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/rules - List all rule configurations
   * Requirements: 8.1
   */
  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      console.log("fetching")
      const configs = await ruleRepository.listConfigurations();
      res.json(configs);
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/rules/:id - Get rule configuration by ID
   * Requirements: 8.2
   */
  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const config = await ruleRepository.getConfiguration(id);

      if (!config) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: `Rule configuration '${id}' not found`,
          },
        };
        return res.status(404).json(errorResponse);
      }

      res.json(config);
    } catch (error) {
      next(error);
    }
  });

  /**
   * PUT /api/rules/:id - Update rule configuration
   * Requirements: 6.3, 8.1, 8.2
   */
  router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const body = req.body;

      // Check if rule exists
      const existing = await ruleRepository.getConfiguration(id);
      if (!existing) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: `Rule configuration '${id}' not found`,
          },
        };
        return res.status(404).json(errorResponse);
      }

      // Create updated configuration with incremented version
      const config: RuleConfiguration = {
        id,
        name: body.name || existing.name,
        version: existing.version + 1,
        rootNodeId: body.rootNodeId ?? existing.rootNodeId,
        nodes: body.nodes ?? existing.nodes,
        schemas: body.schemas ?? existing.schemas,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      };

      // Invalidate cache before saving
      cacheService.invalidate(id);

      const saved = await ruleRepository.saveConfiguration(config);
      res.json(saved);
    } catch (error) {
      next(error);
    }
  });

  /**
   * DELETE /api/rules/:id - Delete rule configuration
   * Requirements: 8.1
   */
  router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      // Invalidate cache
      cacheService.invalidate(id);

      await ruleRepository.deleteConfiguration(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  /**
   * POST /api/rules/:id/execute - Execute rule with JSON input
   * Requirements: 5.1, 5.2, 5.3
   */
  router.post('/:id/execute', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const input = req.body;

      const result = await ruleExecutor.execute(id, input);

      if (result.success) {
        res.json({
          output: result.output,
          pathTaken: result.pathTaken,
          durationMs: result.durationMs,
        });
      } else {
        const errorResponse: ErrorResponse = {
          error: {
            code: result.error?.code || 'EXECUTION_ERROR',
            message: result.error?.message || 'Execution failed',
          },
        };
        res.status(400).json(errorResponse);
      }
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/rules/:id/executions - List executions for a rule
   * Requirements: 5.4
   */
  router.get('/:id/executions', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;

      const executions = await executionRunRepository.listExecutionRuns(id, limit);
      res.json(executions);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
