import { setTimeout as delay } from "node:timers/promises";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { readFileSync } from "node:fs";
import { rootCertificates } from "node:tls";
import type { SQLInputValue } from "node:sqlite";
import { one, type Database, type TransactionOptions } from "./database.ts";

export function postgresSql(sql: string) {
  let parameter = 0;
  return sql.replace(/'(?:''|[^'])*'|\?|\bt\.rowid\b/g, (part) =>
    part === "?" ? `$${++parameter}` : part === "t.rowid" ? "t.insertion_order" : part,
  );
}

export async function createPostgresDatabase(
  connectionString: string,
  bootstrap = true,
  schema = "queuecare",
  log: (message: string) => void = console.log,
): Promise<Database> {
  if (!/^queuecare(?:_test_[a-f0-9]+)?$/.test(schema)) throw new Error("Invalid QueueCare schema.");
  const url = new URL(connectionString);
  const serverless = Boolean(process.env["VERCEL"]);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("DATABASE_URL must be a PostgreSQL connection string.");
  // Credentials stay in the Express process. Never disable certificate verification.
  for (const key of ["sslmode", "ssl", "sslcert", "sslkey", "sslrootcert"])
    url.searchParams.delete(key);
  const connectionOptions = {
    connectionString: url.toString(),
    ssl: {
      rejectUnauthorized: true,
      ca: [
        ...rootCertificates,
        readFileSync(new URL("../certs/supabase-ca.crt", import.meta.url), "utf8"),
      ],
    },
    // A pool of 1 serialised every request behind a single TLS connection;
    // five concurrent page requests could take seconds to queue up.
    max: serverless ? 5 : 10,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: serverless ? 1000 : 30000,
    options: `-c search_path=${schema},pg_catalog -c statement_timeout=15000 -c idle_in_transaction_session_timeout=30000`,
  };
  const pool = new pg.Pool(connectionOptions);
  // Keep Vercel alive until idle connections drain; timers cannot run after suspension.
  if (serverless) attachDatabasePool(pool);
  const channel = `${schema}_updates`;
  let subscriber: pg.Client | undefined;
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  async function listen() {
    const client = new pg.Client(connectionOptions);
    subscriber = client;
    client.on("notification", (message) => {
      if (message.channel === channel && message.payload === "queue:updated")
        for (const listener of listeners) listener();
    });
    client.on("error", () => {
      void client.end().catch(() => {});
    });
    client.on("end", () => {
      if (!stopped && subscriber === client) {
        retry = setTimeout(() => {
          void listen().catch(() => {});
        }, 2000);
        retry.unref();
      }
    });
    try {
      await client.connect();
      await client.query(`LISTEN "${channel}"`);
      for (const listener of listeners) listener();
    } catch (error) {
      await client.end().catch(() => {});
      throw error;
    }
  }
  pool.on("error", () => console.error("QueueCare database connection interrupted."));
  const context = new AsyncLocalStorage<pg.PoolClient>();
  // A suspended function cannot run an idle timer. Reuse while SQL is queued,
  // then close the final connection synchronously before the response can freeze.
  async function acquire() {
    for (let attempt = 0; ; attempt++) {
      try {
        return await pool.connect();
      } catch (error) {
        const failure = error as { code?: string; severity?: string; message?: string };
        // Supavisor rejected this connection before any SQL ran. Never replay a query,
        // write or transaction; only give short serverless bursts time to drain.
        if (
          !serverless ||
          attempt >= 20 ||
          failure.code !== "XX000" ||
          failure.severity !== "FATAL" ||
          !failure.message?.includes("EMAXCONNSESSION")
        )
          throw error;
        await delay(
          Math.round(Math.min(500, 75 * 2 ** Math.min(attempt, 3)) * (0.8 + Math.random() * 0.4)),
        );
      }
    }
  }
  async function query(sql: string, values: SQLInputValue[] = []) {
    const active = context.getStore();
    if (active) return active.query(postgresSql(sql), values);
    // Standard pool checkout/release: compatible with Vercel's
    // attachDatabasePool and safe for Promise.all parallel reads.
    const client = await acquire();
    let discard = false;
    try {
      return await client.query(postgresSql(sql), values);
    } catch (error) {
      discard = true;
      throw error;
    } finally {
      client.release(discard);
    }
  }
  const db: Database = {
    prepare(sql) {
      return {
        get: async (...values) => (await query(sql, values)).rows[0],
        all: async (...values) => (await query(sql, values)).rows,
        run: async (...values) => {
          const result = await query(sql, values);
          return { changes: result.rowCount ?? 0 };
        },
      };
    },
    exec: async (sql) => {
      await query(sql);
    },
    async subscribe(listener) {
      // Vercel uses Socket.IO invalidation plus browser refetch; never holds LISTEN sessions.
      if (serverless) return;
      listeners.add(listener);
      if (!subscriber) await listen();
    },
    async close() {
      stopped = true;
      clearTimeout(retry);
      await subscriber?.end().catch(() => {});
      await pool.end();
    },
    async transaction<T>(action: () => Promise<T>, options?: TransactionOptions): Promise<T> {
      if (context.getStore()) throw new Error("Nested QueueCare transactions are not supported.");
      const client = await acquire();
      let discard = false;
      try {
        await client.query("BEGIN");
        // Serialize queue mutations across requests/processes, including opening a new daily queue.
        if (options?.serialize !== false)
          await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`${schema}:queue`]);
        const value = await context.run(client, action);
        // Delivered only after commit; contains no patient data. Used by persistent servers.
        if (options?.notify !== false)
          await client.query("SELECT pg_notify($1, $2)", [channel, "queue:updated"]);
        await client.query("COMMIT");
        return value;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
        throw error;
      } finally {
        client.release(discard);
      }
    },
  };
  try {
    await db.exec("SELECT 1 FROM clinics LIMIT 1");
    if (bootstrap) await bootstrapDatabase(db, log);
    return db;
  } catch (error) {
    await pool.end();
    // Do not leak a credential-bearing connection URL into logs.
    throw new Error(
      "Unable to initialize the Supabase database. Check DATABASE_URL, connectivity and applied migrations.",
      { cause: error },
    );
  }
}

async function bootstrapDatabase(db: Database, log: (message: string) => void) {
  await db.transaction!(async () => {
    const stamp = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO clinics (id,name,display_name,address,phone,department,doctor_name,opening_time,closing_time,average_consultation_minutes,token_prefix,public_display_show_next,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO NOTHING",
      )
      .run(
        "northstar",
        "Northstar Medical Clinic",
        "Northstar Medical Clinic",
        "14 Canal View Road, Lahore",
        "+92 42 3500 1200",
        "General OPD",
        "Dr. Ayesha Raza",
        "09:00",
        "17:00",
        5,
        "A",
        1,
        stamp,
        stamp,
      );
    await db
      .prepare(
        "UPDATE clinics SET city=COALESCE(city, 'Lahore'), area=COALESCE(area, 'Canal View') WHERE id='northstar'",
      )
      .run();

    // Predefined condition library available to every clinic.
    const predefinedConditions = [
      "Fever",
      "Headache",
      "Migraine",
      "Back pain",
      "Neck pain",
      "Sciatica",
      "Muscle spasm",
      "Joint pain",
      "Arthritis",
      "Disc herniation",
      "Spine injury",
      "Numbness",
      "Dizziness",
      "Fatigue",
      "Cough",
      "Common cold",
      "Infection",
      "Hypertension",
      "Diabetes",
      "Asthma",
      "Allergic rhinitis",
    ];
    for (const name of predefinedConditions) {
      const normalized = name.normalize("NFKC").toLowerCase();
      await db
        .prepare(
          "INSERT INTO conditions (id,name,normalized_name,active,created_at,updated_at) VALUES (?,?,?,1,?,?) ON CONFLICT (normalized_name) DO NOTHING",
        )
        .run(randomUUID(), name, normalized, stamp, stamp);
    }
    const adminUser = await one<{ id: string }>(
      db,
      "SELECT id FROM users WHERE role='admin' ORDER BY created_at,id LIMIT 1",
    );
    if (!adminUser) {
      const email = (process.env["QUEUECARE_ADMIN_EMAIL"] ?? "admin@queuecare.local")
        .trim()
        .toLowerCase();
      const password = process.env["QUEUECARE_ADMIN_PASSWORD"] ?? "";
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 12 ||
        Buffer.byteLength(password, "utf8") > 72
      )
        throw new Error(
          "Set valid QUEUECARE_ADMIN_EMAIL and QUEUECARE_ADMIN_PASSWORD (12–72 bytes) for first startup.",
        );
      if (await one(db, "SELECT id FROM users WHERE email=?", email))
        throw new Error(
          "The bootstrap admin email already belongs to a patient; no role will be changed.",
        );
      const newAdminId = randomUUID();
      await db
        .prepare("INSERT INTO users VALUES (?,?,?,?,?,?,?,?)")
        .run(
          newAdminId,
          "Clinic Staff",
          email,
          "+92 300 0000000",
          await hash(password, 12),
          "admin",
          stamp,
          stamp,
        );
      log(`Supabase admin created: ${email}`);
    }
    const currentDoctor = await one<{ id: string }>(
      db,
      "SELECT id FROM users WHERE role='admin' ORDER BY created_at,id LIMIT 1",
    );
    if (currentDoctor) {
      const hasAvail = await one(db, "SELECT 1 FROM doctor_availability LIMIT 1");
      // Legacy demo schedule is only for fresh installs. On a populated
      // system it would conflict with real clinic schedules for the same doctor.
      if (!hasAvail && currentDoctor) {
        for (let weekday = 0; weekday < 7; weekday++) {
          await db
            .prepare(
              "INSERT INTO doctor_availability (id,doctor_user_id,clinic_id,weekday,start_time,end_time,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
            )
            .run(
              randomUUID(),
              currentDoctor.id,
              "northstar",
              weekday,
              "09:00",
              "17:00",
              stamp,
              stamp,
            );
        }
      }
    }
  });
}
