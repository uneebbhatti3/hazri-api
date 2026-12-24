import { HttpException } from '@nestjs/common';
import { slidingWindow } from '@arcjet/node';
import type { NextFunction, Request, Response } from 'express';
import type { Arcjet } from './arcjet.module';
import { checkDecision } from './check-decision';

/** better-auth paths that take a password or start a sign-up: the brute-force and mass sign-up targets. */
export const AUTH_RATE_LIMITED_PATHS = ['/api/auth/sign-in', '/api/auth/sign-up'];

/**
 * better-auth serves /api/auth/* itself, with no Nest controller to call protect() in,
 * so these routes are checked by Express middleware mounted ahead of it in main.ts.
 */
export function authRateLimit(aj: Arcjet) {
  const client = aj.withRule(slidingWindow({ mode: 'LIVE', interval: '10m', max: 10 }));

  return (req: Request, res: Response, next: NextFunction): void => {
    client
      .protect(req)
      .then((decision) => {
        checkDecision(decision);
        next();
      })
      .catch((error: unknown) => {
        if (error instanceof HttpException) {
          res
            .status(error.getStatus())
            .json({ statusCode: error.getStatus(), message: error.message });
          return;
        }
        next(error);
      });
  };
}
