import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { createDb } from "../db/index.js";
import { users } from "../db/schema.js";
import { hashPassword } from "../modules/auth/password.js";

const args = process.argv.slice(2);
const usernameArg = args[0]?.trim().toLowerCase();
const passwordArg = args[1];
const nameArg = args[2]?.trim() || "Store Admin";

if (!usernameArg || usernameArg.length < 3 || !passwordArg || passwordArg.length < 8) {
  console.error(
    'Usage: npm.cmd run admin:create -- <username(min 3 chars)> <password(min 8 chars)> ["Full Name"]',
  );
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to create an admin account.");
}

const { pool, db } = createDb(databaseUrl);
try {
  const passwordHash = await hashPassword(passwordArg);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${usernameArg}`)
    .limit(1);

  if (existing.length > 0 && existing[0]) {
    await db
      .update(users)
      .set({
        name: nameArg,
        passwordHash,
        role: "admin",
      })
      .where(eq(users.id, existing[0].id));
    console.log(`Updated existing user ${usernameArg} to admin.`);
  } else {
    await db.insert(users).values({
      name: nameArg,
      username: usernameArg,
      passwordHash,
      role: "admin",
    });
    console.log(`Created admin user ${usernameArg}.`);
  }
} finally {
  await pool.end();
}
