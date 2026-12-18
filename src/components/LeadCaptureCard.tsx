"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Mail, PhoneCall } from "lucide-react";
import type { CostReport, SpendBand, WorkloadLine } from "@/lib/types";

interface LeadCaptureCardProps {
  workload: WorkloadLine[];
  report: CostReport;
}

const SPEND_BANDS: SpendBand[] = [
  "<$500/mo",
  "$500–$2k/mo",
  "$2k–$10k/mo",
  "$10k–$50k/mo",
  "$50k+/mo",
];

export function LeadCaptureCard({ workload, report }: LeadCaptureCardProps) {
  const isHighSavings = report.totals.savingsTier === "high";
  const isAlreadyLean = report.totals.savingsTier === "already_lean";

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand | "">("");
  const [wantsCall, setWantsCall] = useState(isHighSavings);
  const [website, setWebsite] = useState(""); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    id: string;
    publicUrl: string;
    emailSent: boolean;
    emailNotice?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName || undefined,
          role: role || undefined,
          spendBand: spendBand || undefined,
          wantsCall,
          alertOnly: isAlreadyLean,
          website,
          workload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save report. Please check your email.");
        return;
      }
      setSavedResult({
        id: data.id,
        publicUrl: data.publicUrl,
        emailSent: Boolean(data.emailSent),
        emailNotice: data.emailNotice,
      });
    } catch {
      setError("Network error while saving your report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyShareUrl() {
    if (!savedResult) return;
    await navigator.clipboard.writeText(savedResult.publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      id="save-report"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      {savedResult ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-emerald-100 p-2 text-emerald-700">
              <Check className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {isAlreadyLean
                  ? "Price-drop alert saved & share link ready"
                  : "Report saved & share link ready"}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {savedResult.emailSent
                  ? "We emailed a copy of this report to your inbox."
                  : `Saved to database. ${savedResult.emailNotice || ""}`}{" "}
                Your email and company name are stripped from the public URL.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              aria-label="Shareable report URL"
              value={savedResult.publicUrl}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            />
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy Link
                </>
              )}
            </button>
            <a
              href={`/r/${savedResult.id}`}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Open Public Page
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Mail className="h-5 w-5 text-slate-700" aria-hidden="true" />
              {isAlreadyLean
                ? "Tell me when prices drop for my stack"
                : "Save & Share This Report"}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {isAlreadyLean
                ? "Your stack is already efficient. Enter your email to get a private report link and an alert if any model in your stack drops in price."
                : "Get a permanent shareable link (with an auto-generated savings card for Slack/X) emailed to you. Email and company name are stripped from public links."}
            </p>
          </div>

          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="lead-website">Website</label>
            <input
              id="lead-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Work Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                placeholder="alex@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-semibold text-slate-700"
              >
                Company Name (optional, never shown publicly)
              </label>
              <input
                id="lead-company"
                type="text"
                placeholder="Acme AI"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-xs font-semibold text-slate-700"
              >
                Role (optional)
              </label>
              <input
                id="lead-role"
                type="text"
                placeholder="CTO / Staff Engineer / Founder"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-spend-band"
                className="block text-xs font-semibold text-slate-700"
              >
                Total Monthly LLM Spend Band (optional)
              </label>
              <select
                id="lead-spend-band"
                value={spendBand}
                onChange={(e) => setSpendBand(e.target.value as SpendBand | "")}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="">Select spend band...</option>
                {SPEND_BANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isHighSavings && (
            <label className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
              <input
                type="checkbox"
                checked={wantsCall}
                onChange={(e) => setWantsCall(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-700"
              />
              <span>
                <span className="inline-flex items-center gap-1 font-semibold">
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  Offer me a 15-min Meterline capacity call
                </span>
                <span className="block text-xs text-emerald-800">
                  Lock in 20% off list rates + automated prompt caching and
                  complexity routing across providers.
                </span>
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting
              ? "Generating shareable link..."
              : isAlreadyLean
                ? "Save Report & Enable Price Alerts"
                : "Email Me & Generate Public Share Link"}
          </button>
        </form>
      )}
    </div>
  );
}
