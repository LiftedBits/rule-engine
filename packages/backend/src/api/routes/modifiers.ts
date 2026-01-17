/**
 * Modifiers API routes
 * Requirements: 7.2
 */

import { Router, Request, Response } from 'express';
import { getAvailableModifiers } from '@rule-engine/shared';

/**
 * Creates the modifiers router
 */
export function createModifiersRouter(): Router {
  const router = Router();

  /**
   * GET /api/modifiers - List available modifier functions
   * Requirements: 7.2
   */
  router.get('/', (_req: Request, res: Response) => {
    const modifiers = getAvailableModifiers();

    // Return modifier definitions without the execute function
    const modifierList = modifiers.map((mod) => ({
      id: mod.id,
      name: mod.name,
      description: mod.description,
      sourceCount: mod.sourceCount ?? 1,
      inputType: mod.inputType,
      outputType: mod.outputType,
      parameters: mod.parameters,
    }));

    res.json(modifierList);
  });

  return router;
}
