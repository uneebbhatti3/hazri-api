import { z } from 'zod';

/**
 * Every environment variable the API reads. The app refuses to start if one is
 * missing or invalid. Add new variables here, to `.env.example` and to docs/deployment.md.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8000),
  /** Pooled connection string used by the running app (Neon: the -pooler host). */
  DATABASE_URL: z.url(),
  /** Comma-separated list of allowed browser origins. */
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
  /** Git commit SHA baked into the Docker image at build time. */
  APP_VERSION: z.string().default('dev'),
  /** Signs Better Auth sessions and cookies. Generate with `openssl rand -base64 32`. */
  BETTER_AUTH_SECRET: z.string().min(32),
  /** Public URL of this API; Google redirects to `<BETTER_AUTH_URL>/api/auth/callback/google`. */
  BETTER_AUTH_URL: z.url(),
  /** Google OAuth client (Google Cloud console, OAuth client ID, type Web application). */
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  /** Resend API key, used to send transactional email. */
  RESEND_API_KEY: z.string().startsWith('re_'),
  /** Arcjet actor key (`ajkey_`), from the Arcjet console or `arcjet sites get-key`. */
  ARCJET_KEY: z.string().startsWith('ajkey_'),
  /** Set to `development` locally so Arcjet accepts localhost requests. Unset on Render. */
  ARCJET_ENV: z.literal('development').optional(),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }
  return result.data;
}
