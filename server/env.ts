import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  APP_URL: z.string().url().default("http://127.0.0.1:4173"),
  PAYMENT_WEBHOOK_SECRET: z
    .string()
    .min(8)
    .default("dev_fake_payment_webhook_secret"),
});

export type Env = z.infer<typeof envSchema>;

/** Parse and validate environment variables, failing loudly on missing/invalid config. */
export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".") || "env"}: ${i.message}`);
    throw new Error(`Invalid environment configuration: ${details.join("; ")}`);
  }
  return parsed.data;
}
