/**
 * Express middleware for the Rule Engine API
 * Requirements: 5.1
 */

import { Request, Response, NextFunction } from 'express';
import { ErrorResponse } from '@rule-engine/shared';

/**
 * Request logging middleware
 * Logs incoming requests with method, path, and timestamp
 */
export function requestLogger(req: Request, _res: Response, next: NextFunction): void {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
}

/**
 * Error handling middleware
 * Catches errors and returns standardized error responses
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('Error:', err.message);

  const errorResponse: ErrorResponse = {
    error: {
      code: 'INTERNAL_ERROR',
      message: err.message || 'An unexpected error occurred',
    },
  };

  res.status(500).json(errorResponse);
}

/**
 * Not found handler for undefined routes
 */
export function notFoundHandler(_req: Request, res: Response): void {
  const errorResponse: ErrorResponse = {
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found',
    },
  };

  res.status(404).json(errorResponse);
}
