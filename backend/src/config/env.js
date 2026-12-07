const dotenv = require('dotenv');
const { z } = require('zod');
const { parseSecret } = require('../services/render/renderToken');

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGINS: z.string().default(''),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  // Estimated RapidAPI credit budget (0 disables a limit) and video details lookups per IP per 15 minutes.
  CREDIT_DAILY_LIMIT: z.coerce.number().int().min(0).default(100),
  CREDIT_MONTHLY_LIMIT: z.coerce.number().int().min(0).default(1000),
  CREDIT_MIN_REMAINING: z.coerce.number().int().min(0).default(20),
  CREDIT_COST_YOUTUBE: z.coerce.number().int().min(0).default(2),
  CREDIT_COST_INSTAGRAM: z.coerce.number().int().min(0).default(1),
  // Provisional: the provider's exact Facebook cost is not confirmed.
  CREDIT_COST_FACEBOOK: z.coerce.number().int().min(0).default(2),
  VIDEO_INFO_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  RAPIDAPI_KEY: z.string().optional().default(''),
  RAPIDAPI_HOST: z.string().optional().default(''),
  // 32-byte key (64 hex chars or base64) for encrypted, restart-proof render ids. Same value on every instance.
  RENDER_TOKEN_SECRET: z
    .string()
    .optional()
    .default('')
    .refine((value) => !value.trim() || parseSecret(value) !== null, 'must be 32 bytes: 64 hex characters or base64'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

module.exports = {
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  port: env.PORT,
  corsOrigins: env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
  },
  credits: {
    dailyLimit: env.CREDIT_DAILY_LIMIT,
    monthlyLimit: env.CREDIT_MONTHLY_LIMIT,
    minRemaining: env.CREDIT_MIN_REMAINING,
    costs: { youtube: env.CREDIT_COST_YOUTUBE, instagram: env.CREDIT_COST_INSTAGRAM, facebook: env.CREDIT_COST_FACEBOOK },
  },
  videoInfoRateLimitMax: env.VIDEO_INFO_RATE_LIMIT_MAX,
  rapidApi: {
    key: env.RAPIDAPI_KEY,
    host: env.RAPIDAPI_HOST,
    isConfigured: Boolean(env.RAPIDAPI_KEY && env.RAPIDAPI_HOST),
  },
  // Never logged. Empty means memory-only render ids (previous behaviour).
  renderTokenSecret: env.RENDER_TOKEN_SECRET.trim(),
};
