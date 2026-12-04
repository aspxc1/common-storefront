import { createApp } from "../server/app.ts";
import { createDb } from "../server/db/index.ts";
import { loadEnv } from "../server/env.ts";

const env = loadEnv();
const appUrl =
  process.env.APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ||
  env.APP_URL;

const { db } = createDb(env.DATABASE_URL);
const app = createApp(db, { appUrl, serveStatic: false });

export default app;
