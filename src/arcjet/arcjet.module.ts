import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import arcjet, { shield } from '@arcjet/node';
import type { Env } from '../config/env.schema';

export const ARCJET = Symbol('ARCJET');

export function createArcjet(key: string) {
  // Shield (SQLi, XSS and similar) runs on every route that calls protect(). Routes add their own rules with withRule().
  return arcjet({ key, rules: [shield({ mode: 'LIVE' })] });
}

export type Arcjet = ReturnType<typeof createArcjet>;

/** One Arcjet client for the app, so withRule() clones share its decision cache. */
@Global()
@Module({
  providers: [
    {
      provide: ARCJET,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): Arcjet =>
        createArcjet(config.get('ARCJET_KEY', { infer: true })),
    },
  ],
  exports: [ARCJET],
})
export class ArcjetModule {}
