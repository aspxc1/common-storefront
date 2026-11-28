import { createApp } from "./app.ts";
import { createDb } from "./db/index.ts";
import { loadEnv } from "./env.ts";

const env = loadEnv();
const { pool, db } = createDb(env.DATABASE_URL);
const app = createApp(db, { appUrl: env.APP_URL });

const server = app.listen(env.PORT, "127.0.0.1", () => {
  console.log(`API listening on http://127.0.0.1:${env.PORT}`);
});

function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
