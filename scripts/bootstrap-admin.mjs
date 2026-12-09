import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";
import { requireStrongPassword } from "./password-policy.mjs";

async function bootstrapAdmin() {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!databaseUrl) throw new Error("DATABASE_URL must be set.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }
  const password = requireStrongPassword("ADMIN_PASSWORD", process.env.ADMIN_PASSWORD);
  const passwordHash = await bcrypt.hash(password, 12);
  const pool = new pg.Pool({ connectionString: databaseUrl });

  try {
    await pool.query(
      `INSERT INTO "User" ("id","name","email","password","role","updatedAt")
       VALUES ($1,'System Administrator',$2,$3,'ADMIN',NOW())
       ON CONFLICT ("email") DO UPDATE SET
         "name"=EXCLUDED."name","password"=EXCLUDED."password","role"='ADMIN',"updatedAt"=NOW()`,
      [randomUUID(), email, passwordHash],
    );
    console.log(`Administrator account is ready for ${email}.`);
  } finally {
    await pool.end();
  }
}

bootstrapAdmin().catch((error) => {
  console.error("Admin bootstrap failed:", error);
  process.exitCode = 1;
});
