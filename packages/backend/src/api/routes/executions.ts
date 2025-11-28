/**
 * Executions API routes
 * Requirements: 5.4
 */

import { Router, Request, Response, NextFunction } from 'express';
import { ErrorResponse } from '@rule-engine/shared';
import { ApiDependencies } from '../app';

/**
 * Creates the executions router for execution history endpoints
 */
export function createExecutionsRouter(deps: ApiDependencies): Router {
  const router = Router();
  const { executionRunRepository } = deps;

  /**
   * GET /api/executions/:id - Get specific execution run
   * Requirements: 5.4
   */
  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const execution = await executionRunRepository.getExecutionRun(id);

      if (!execution) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: `Execution run '${id}' not found`,
          },
        };
        return res.status(404).json(errorResponse);
      }

      res.json(execution);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
