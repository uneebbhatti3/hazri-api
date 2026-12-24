import { HttpStatus } from '@nestjs/common';
import type { ArcjetDecision } from '@arcjet/node';
import { checkDecision } from './check-decision';

function decision(state: 'allowed' | 'rate-limited' | 'denied' | 'errored'): ArcjetDecision {
  return {
    isDenied: () => state === 'rate-limited' || state === 'denied',
    isErrored: () => state === 'errored',
    reason: { isRateLimit: () => state === 'rate-limited', message: 'timeout' },
  } as unknown as ArcjetDecision;
}

describe('checkDecision', () => {
  it('allows an allowed request', () => {
    expect(() => checkDecision(decision('allowed'))).not.toThrow();
  });

  it('answers 429 for a rate limit', () => {
    expect(() => checkDecision(decision('rate-limited'))).toThrow(
      expect.objectContaining({ status: HttpStatus.TOO_MANY_REQUESTS }),
    );
  });

  it('answers 403 for any other denial', () => {
    expect(() => checkDecision(decision('denied'))).toThrow(
      expect.objectContaining({ status: HttpStatus.FORBIDDEN }),
    );
  });

  it('fails open when Arcjet errored', () => {
    expect(() => checkDecision(decision('errored'))).not.toThrow();
  });
});
