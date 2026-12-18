-- TokenTrim (by Meterline) Postgres / Neon Schema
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
);

CREATE INDEX IF NOT EXISTS idx_lead_reports_created_at
  ON lead_reports (created_at DESC);

CREATE TABLE IF NOT EXISTS daily_llm_spend (
  utc_date TEXT PRIMARY KEY,
  spent_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  request_count INTEGER NOT NULL DEFAULT 0
);
