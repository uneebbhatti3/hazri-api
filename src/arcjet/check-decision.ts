import { ForbiddenException, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArcjetDecision } from '@arcjet/node';

const logger = new Logger('Arcjet');

/**
 * Throws 429 for a rate limit and 403 for any other denial.
 * An errored decision (Arcjet unreachable) is logged and allowed: rate limits and Shield fail open.
 */
export function checkDecision(decision: ArcjetDecision): void {
  if (decision.isDenied()) {
    if (decision.reason.isRateLimit()) {
      throw new HttpException('Too many requests, try again later', HttpStatus.TOO_MANY_REQUESTS);
    }
    throw new ForbiddenException();
  }
  if (decision.isErrored()) {
    logger.warn(`Decision errored, request allowed: ${decision.reason.message}`);
  }
}
