import { createApp } from "./app.ts";
import { createDb } from "./db/index.ts";
import { loadEnv } from "./env.ts";
import { releaseExpiredReservations } from "./modules/orders/orders.service.ts";

const RESERVATION_SWEEP_INTERVAL_MS = 60_000;

const env = loadEnv();
const { pool, db } = createDb(env.DATABASE_URL);
const app = createApp(db, { appUrl: env.APP_URL });

const sweeper = setInterval(() => {
  void releaseExpiredReservations(db).catch((err) => {
    console.error("Failed to release expired reservations:", err);
  });
}, RESERVATION_SWEEP_INTERVAL_MS);
sweeper.unref();

const host = env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";
const server = app.listen(env.PORT, host, () => {
  console.log(`API listening on http://${host}:${env.PORT}`);
});

function shutdown() {
  clearInterval(sweeper);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
