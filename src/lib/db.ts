import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { CostReport, PublicReportRecord, SpendBand, WorkloadLine } from "./types";

export interface CreateLeadReportInput {
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: SpendBand;
  wantsCall?: boolean;
  alertOnly?: boolean;
  workload: WorkloadLine[];
  report: CostReport;
}

export interface StoredLeadReport {
  id: string;
  createdAt: string;
  email: string;
  companyName: string | null;
  role: string | null;
  spendBand: SpendBand | null;
  wantsCall: boolean;
  alertOnly: boolean;
  workload: WorkloadLine[];
  report: CostReport;
}

function generatePublicId(): string {
  return crypto.randomBytes(6).toString("base64url");
}

function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function stripPrivateFields(row: StoredLeadReport): PublicReportRecord {
  return {
    id: row.id,
    createdAt: row.createdAt,
    workload: row.workload,
    report: row.report,
    spendBand: row.spendBand,
  };
}

// ---------------- Neon Postgres Backend ----------------

let neonInitialized = false;

async function getNeonSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const sql = neon(url);
  if (!neonInitialized) {
    await sql`
      CREATE TABLE IF NOT EXISTS lead_reports (
        id TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        email TEXT NOT NULL,
        company_name TEXT,
        role TEXT,
        spend_band TEXT,
        wants_call BOOLEAN NOT NULL DEFAULT FALSE,
        alert_only BOOLEAN NOT NULL DEFAULT FALSE,
        workload_json JSONB NOT NULL,
        report_json JSONB NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS daily_llm_spend (
        utc_date TEXT PRIMARY KEY,
        spent_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        request_count INTEGER NOT NULL DEFAULT 0
      )
    `;
    neonInitialized = true;
  }
  return sql;
}

// ---------------- Local SQLite Fallback (dev/test without DATABASE_URL) ----------------

interface LocalDbHandle {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...args: unknown[]) => unknown;
    get: (...args: unknown[]) => Record<string, unknown> | undefined;
  };
}

let localDbPromise: Promise<LocalDbHandle> | null = null;

async function getLocalSqlite(): Promise<LocalDbHandle> {
  if (!localDbPromise) {
    localDbPromise = (async () => {
      const dataDir = path.join(process.cwd(), ".data");
      fs.mkdirSync(dataDir, { recursive: true });
      const dbPath = path.join(dataDir, "tokentrim.db");
      const sqliteMod = await import("node:sqlite");
      const db = new sqliteMod.DatabaseSync(dbPath);
      db.exec(`
        CREATE TABLE IF NOT EXISTS lead_reports (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          email TEXT NOT NULL,
          company_name TEXT,
          role TEXT,
          spend_band TEXT,
          wants_call INTEGER NOT NULL DEFAULT 0,
          alert_only INTEGER NOT NULL DEFAULT 0,
          workload_json TEXT NOT NULL,
          report_json TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS daily_llm_spend (
          utc_date TEXT PRIMARY KEY,
          spent_usd REAL NOT NULL DEFAULT 0,
          request_count INTEGER NOT NULL DEFAULT 0
        );
      `);
      return db as unknown as LocalDbHandle;
    })();
  }
  return localDbPromise;
}

export async function saveLeadReport(
  input: CreateLeadReportInput,
): Promise<PublicReportRecord> {
  const id = generatePublicId();
  const createdAt = new Date().toISOString();
  const sql = await getNeonSql();

  if (sql) {
    await sql`
      INSERT INTO lead_reports (
        id, created_at, email, company_name, role, spend_band, wants_call, alert_only, workload_json, report_json
      ) VALUES (
        ${id},
        ${createdAt},
        ${input.email},
        ${input.companyName ?? null},
        ${input.role ?? null},
        ${input.spendBand ?? null},
        ${Boolean(input.wantsCall)},
        ${Boolean(input.alertOnly)},
        ${JSON.stringify(input.workload)}::jsonb,
        ${JSON.stringify(input.report)}::jsonb
      )
    `;
  } else {
    const db = await getLocalSqlite();
    db.prepare(
      `INSERT INTO lead_reports (
        id, created_at, email, company_name, role, spend_band, wants_call, alert_only, workload_json, report_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      createdAt,
      input.email,
      input.companyName ?? null,
      input.role ?? null,
      input.spendBand ?? null,
      input.wantsCall ? 1 : 0,
      input.alertOnly ? 1 : 0,
      JSON.stringify(input.workload),
      JSON.stringify(input.report),
    );
  }

  return {
    id,
    createdAt,
    workload: input.workload,
    report: input.report,
    spendBand: input.spendBand ?? null,
  };
}

export async function getPublicReportById(
  id: string,
): Promise<PublicReportRecord | null> {
  if (!id || id.length > 32) return null;
  const sql = await getNeonSql();

  if (sql) {
    const rows = await sql`
      SELECT id, created_at, email, company_name, role, spend_band, wants_call, alert_only, workload_json, report_json
      FROM lead_reports
      WHERE id = ${id}
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) return null;
    return stripPrivateFields({
      id: String(row.id),
      createdAt: new Date(String(row.created_at)).toISOString(),
      email: String(row.email),
      companyName: row.company_name ? String(row.company_name) : null,
      role: row.role ? String(row.role) : null,
      spendBand: (row.spend_band as SpendBand | null) ?? null,
      wantsCall: Boolean(row.wants_call),
      alertOnly: Boolean(row.alert_only),
      workload: row.workload_json as WorkloadLine[],
      report: row.report_json as CostReport,
    });
  }

  const db = await getLocalSqlite();
  const row = db
    .prepare(
      `SELECT id, created_at, email, company_name, role, spend_band, wants_call, alert_only, workload_json, report_json
       FROM lead_reports WHERE id = ? LIMIT 1`,
    )
    .get(id);

  if (!row) return null;
  return stripPrivateFields({
    id: String(row.id),
    createdAt: String(row.created_at),
    email: String(row.email),
    companyName: row.company_name ? String(row.company_name) : null,
    role: row.role ? String(row.role) : null,
    spendBand: (row.spend_band as SpendBand | null) ?? null,
    wantsCall: Boolean(row.wants_call),
    alertOnly: Boolean(row.alert_only),
    workload: JSON.parse(String(row.workload_json)) as WorkloadLine[],
    report: JSON.parse(String(row.report_json)) as CostReport,
  });
}

export async function getDailyLlmSpendUsd(
  utcDate: string = getTodayUtcDate(),
): Promise<{ spentUsd: number; requestCount: number }> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = await sql`
      SELECT spent_usd, request_count FROM daily_llm_spend WHERE utc_date = ${utcDate} LIMIT 1
    `;
    const row = rows[0];
    return {
      spentUsd: row ? Number(row.spent_usd) : 0,
      requestCount: row ? Number(row.request_count) : 0,
    };
  }

  const db = await getLocalSqlite();
  const row = db
    .prepare(
      `SELECT spent_usd, request_count FROM daily_llm_spend WHERE utc_date = ? LIMIT 1`,
    )
    .get(utcDate);
  return {
    spentUsd: row ? Number(row.spent_usd) : 0,
    requestCount: row ? Number(row.request_count) : 0,
  };
}

export async function reserveDailyLlmBudget(params: {
  estimatedCostUsd: number;
  maxDailyBudgetUsd: number;
  utcDate?: string;
}): Promise<{ allowed: boolean; spentUsd: number }> {
  const utcDate = params.utcDate ?? getTodayUtcDate();
  const sql = await getNeonSql();

  if (sql) {
    await sql`
      INSERT INTO daily_llm_spend (utc_date, spent_usd, request_count)
      VALUES (${utcDate}, 0, 0)
      ON CONFLICT (utc_date) DO NOTHING
    `;
    const updated = await sql`
      UPDATE daily_llm_spend
      SET spent_usd = spent_usd + ${params.estimatedCostUsd},
          request_count = request_count + 1
      WHERE utc_date = ${utcDate}
        AND spent_usd + ${params.estimatedCostUsd} <= ${params.maxDailyBudgetUsd}
      RETURNING spent_usd
    `;
    if (updated.length === 0) {
      const current = await getDailyLlmSpendUsd(utcDate);
      return { allowed: false, spentUsd: current.spentUsd };
    }
    return { allowed: true, spentUsd: Number(updated[0].spent_usd) };
  }

  const db = await getLocalSqlite();
  db.prepare(
    `INSERT OR IGNORE INTO daily_llm_spend (utc_date, spent_usd, request_count) VALUES (?, 0, 0)`,
  ).run(utcDate);
  const current = await getDailyLlmSpendUsd(utcDate);
  if (current.spentUsd + params.estimatedCostUsd > params.maxDailyBudgetUsd) {
    return { allowed: false, spentUsd: current.spentUsd };
  }
  db.prepare(
    `UPDATE daily_llm_spend SET spent_usd = spent_usd + ?, request_count = request_count + 1 WHERE utc_date = ?`,
  ).run(params.estimatedCostUsd, utcDate);
  return {
    allowed: true,
    spentUsd: current.spentUsd + params.estimatedCostUsd,
  };
}
