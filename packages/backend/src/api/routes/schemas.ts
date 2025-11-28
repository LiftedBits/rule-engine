/**
 * Schemas API routes
 * Requirements: 1.5
 */

import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Schema, ErrorResponse, validateSchema } from '@rule-engine/shared';
import { ApiDependencies } from '../app';

/**
 * Creates the schemas router with all schema-related endpoints
 */
export function createSchemasRouter(deps: ApiDependencies): Router {
  const router = Router();
  const { schemaRepository } = deps;

  /**
   * POST /api/schemas - Create schema
   * Requirements: 1.5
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

      if (!body.fields || !Array.isArray(body.fields)) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing or invalid required field: fields (must be an array)',
          },
        };
        return res.status(400).json(errorResponse);
      }

      const schema: Schema = {
        id: body.id || uuidv4(),
        name: body.name,
        fields: body.fields,
      };

      // Validate schema structure
      const validationResult = validateSchema(schema);
      if (!validationResult.valid) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: validationResult.errors.join('; '),
          },
        };
        return res.status(400).json(errorResponse);
      }

      const saved = await schemaRepository.saveSchema(schema);
      res.status(201).json(saved);
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/schemas - List schemas
   * Requirements: 1.5
   */
  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const schemas = await schemaRepository.listSchemas();
      res.json(schemas);
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/schemas/:id - Get schema by ID
   * Requirements: 1.5
   */
  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const schema = await schemaRepository.getSchema(id);

      if (!schema) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: `Schema '${id}' not found`,
          },
        };
        return res.status(404).json(errorResponse);
      }

      res.json(schema);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
