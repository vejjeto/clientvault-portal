import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { type SqliteRemoteDatabase, drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

export type ClientVaultDatabase = SqliteRemoteDatabase<typeof schema>;

export interface DatabaseContext {
  sqlite: DatabaseSync;
  db: ClientVaultDatabase;
}

const MIGRATION_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    brand_color TEXT NOT NULL,
    logo_initials TEXT NOT NULL,
    support_email TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS clients (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    company_name TEXT NOT NULL,
    email TEXT NOT NULL,
    portal_slug TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'onboarding', 'archived')),
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS checklists (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    period_label TEXT NOT NULL,
    due_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS checklist_items (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    checklist_id TEXT NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0, 1)),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'approved', 'rejected')),
    submission_filename TEXT,
    submission_note TEXT,
    review_note TEXT,
    submitted_at TEXT,
    reviewed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS idx_clients_tenant ON clients(tenant_id, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_checklists_tenant_client ON checklists(tenant_id, client_id)",
  "CREATE INDEX IF NOT EXISTS idx_items_tenant_checklist ON checklist_items(tenant_id, checklist_id)",
  "CREATE INDEX IF NOT EXISTS idx_items_tenant_status ON checklist_items(tenant_id, status)",
  "CREATE INDEX IF NOT EXISTS idx_audit_tenant_created ON audit_logs(tenant_id, created_at DESC)",
];

export function runMigrations(sqlite: DatabaseSync): void {
  sqlite.exec("PRAGMA foreign_keys = ON;");
  for (const stmt of MIGRATION_STATEMENTS) {
    sqlite.exec(stmt);
  }
}

function toSqlParams(params: unknown[]): SQLInputValue[] {
  return params.map((value) => {
    if (value === null || value === undefined) return null;
    if (typeof value === "boolean") return value ? 1 : 0;
    if (
      typeof value === "number" ||
      typeof value === "bigint" ||
      typeof value === "string" ||
      value instanceof Uint8Array
    ) {
      return value;
    }
    return String(value);
  });
}

export function createDatabase(dbPath: string): DatabaseContext {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec(
    "PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA temp_store = MEMORY;",
  );
  if (dbPath !== ":memory:") {
    sqlite.exec(
      "PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA cache_size = -16000; PRAGMA journal_size_limit = 67108864;",
    );
  }
  runMigrations(sqlite);

  const db = drizzle(
    async (sqlText, params, method) => {
      const stmt = sqlite.prepare(sqlText);
      const bound = toSqlParams(params);

      if (method === "run") {
        stmt.run(...bound);
        return { rows: [] };
      }

      stmt.setReturnArrays(true);
      if (method === "get") {
        const row = stmt.get(...bound);
        return { rows: (row ?? undefined) as unknown as unknown[] };
      }

      return { rows: stmt.all(...bound) as unknown as unknown[][] };
    },
    { schema },
  );

  return { sqlite, db };
}

export function resolveDbPath(rawUrl = process.env.DATABASE_URL): string {
  const raw = rawUrl?.trim();
  if (!raw) {
    return path.resolve(process.cwd(), "data", "clientvault.db");
  }
  if (/^postgres(?:ql)?:\/\//i.test(raw)) {
    throw new Error(
      "Unsupported DATABASE_URL protocol (postgres://). ClientVault Portal runs on node:sqlite WAL — use file:./data/clientvault.db or :memory:.",
    );
  }
  if (raw === ":memory:") return raw;
  const cleaned = raw.startsWith("file:") ? raw.slice(5) : raw;
  return path.isAbsolute(cleaned)
    ? cleaned
    : path.resolve(process.cwd(), cleaned);
}

const globalForDb = globalThis as unknown as {
  __clientVaultDbCtx?: DatabaseContext;
};

export function getDbContext(): DatabaseContext {
  if (!globalForDb.__clientVaultDbCtx) {
    globalForDb.__clientVaultDbCtx = createDatabase(resolveDbPath());
  }
  return globalForDb.__clientVaultDbCtx;
}
