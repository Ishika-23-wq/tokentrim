"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calculator,
  ChevronDown,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import {
  MODEL_CATALOG,
  PRICING_LAST_VERIFIED,
  PROVIDER_META,
  TASK_TYPE_LABELS,
  getModelsByProvider,
} from "@/lib/pricing-catalog";
import type {
  CostReport,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "@/lib/types";
import { LeadCaptureCard } from "./LeadCaptureCard";
import { ReportView } from "./ReportView";

const STORAGE_KEY = "tokentrim_workload_v1";

const DEFAULT_WORKLOAD: WorkloadLine[] = [
  {
    id: "line-default-1",
    label: "Customer Support Bot",
    provider: "openai",
    modelId: "gpt-6-2-astra",
    requestsPerMonth: 40000,
    avgInputTokens: 3600,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchEligibleShare: 0.0,
  },
  {
    id: "line-default-2",
    label: "Nightly Ticket Tagger",
    provider: "openai",
    modelId: "gpt-6-2-astra",
    requestsPerMonth: 200000,
    avgInputTokens: 600,
    avgOutputTokens: 40,
    taskType: "classification",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.25,
    batchEligibleShare: 1.0,
  },
];

const ALREADY_LEAN_PRESET: WorkloadLine[] = [
  {
    id: "line-lean-1",
    label: "Tagging Pipeline (Already Optimized)",
    provider: "groq",
    modelId: "llama-3-1-8b-instant",
    requestsPerMonth: 150000,
    avgInputTokens: 500,
    avgOutputTokens: 30,
    taskType: "classification",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.1,
    batchEligibleShare: 0.5,
  },
];

const EXAMPLE_PLAIN_ENGLISH =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const PROVIDERS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
];

function createBlankLine(index: number): WorkloadLine {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload Line ${index}`,
    provider: "openai",
    modelId: "gpt-6-2-sol",
    requestsPerMonth: 50000,
    avgInputTokens: 1500,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.4,
    batchEligibleShare: 0.0,
  };
}

function InferredBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
      Inferred
    </span>
  );
}

export function OptimizerWorkbench() {
  const [hydrated, setHydrated] = useState(false);
  const [plainText, setPlainText] = useState(EXAMPLE_PLAIN_ENGLISH);
  const [simulateAiOff, setSimulateAiOff] = useState(false);
  const [parsingAi, setParsingAi] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: "review" | "fallback";
    message: string;
  } | null>(null);

  const [lines, setLines] = useState<WorkloadLine[]>(DEFAULT_WORKLOAD);
  const [report, setReport] = useState<CostReport | null>(null);

  // Restore saved form state across page reloads without synchronous setState in effect
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            plainText?: string;
            lines?: WorkloadLine[];
          };
          if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
            setLines(parsed.lines);
          }
          if (typeof parsed.plainText === "string") {
            setPlainText(parsed.plainText);
          }
        }
      } catch {
        // Ignore corrupt storage
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ plainText, lines }));
    } catch {
      // Ignore storage quota errors
    }
  }, [plainText, lines, hydrated]);

  async function handleAiIntake(e: React.FormEvent) {
    e.preventDefault();
    setParsingAi(true);
    setIntakeNotice(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: plainText,
          simulateAiOff,
        }),
      });
      const data = await res.json();

      if (data.status === "success" && Array.isArray(data.lines)) {
        setLines(data.lines);
        setReport(null); // Require explicit user review before cost calculation
        setIntakeNotice({
          type: "review",
          message:
            "Review and edit the extracted fields below (values tagged Inferred were estimated by the parser) before calculating your cost breakdown.",
        });
      } else {
        setIntakeNotice({
          type: "fallback",
          message:
            data.fallbackReason ||
            data.error ||
            "AI intake could not parse right now. Use the manual form below.",
        });
      }
    } catch {
      setIntakeNotice({
        type: "fallback",
        message:
          "Network error calling AI intake. Switched to the manual workload form below.",
      });
    } finally {
      setParsingAi(false);
    }
  }

  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        if (patch.provider && patch.provider !== l.provider) {
          const providerModels = getModelsByProvider(patch.provider);
          next.modelId = providerModels[0]?.id ?? MODEL_CATALOG[0].id;
        }
        return next;
      }),
    );
  }

  function addLine() {
    setLines((prev) => [...prev, createBlankLine(prev.length + 1)]);
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function handleCalculate() {
    const computed = calculateWorkloadReport(lines);
    setReport(computed);
    setTimeout(() => {
      document
        .getElementById("results-anchor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function resetToExample() {
    setPlainText(EXAMPLE_PLAIN_ENGLISH);
    setLines(DEFAULT_WORKLOAD);
    setIntakeNotice(null);
    setReport(null);
  }

  function loadAlreadyLeanPreset() {
    setLines(ALREADY_LEAN_PRESET);
    setIntakeNotice(null);
    setReport(null);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
              T
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                TokenTrim
              </span>
              <span className="ml-1.5 text-xs font-medium text-slate-500">
                by Meterline
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="hidden sm:inline">
              6 providers · 18 models · Verified {PRICING_LAST_VERIFIED}
            </span>
            <a
              href="#faq"
              className="rounded-md px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              FAQ
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            Free LLM API Cost Audit · No login required
          </div>
          <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Cut your LLM API bill without guessing on quality
          </h1>
          <p className="max-w-2xl text-base text-slate-600">
            Describe your workloads in plain English or fill the numbers below.
            Get deterministic savings from model downgrades, routing, prompt
            caching, and batch pricing.
          </p>

          {/* Mocked social proof strip (clearly labeled) */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-slate-600">
            <span className="font-medium text-slate-800">
              Sample benchmarks (illustrative):
            </span>
            <span>Support bot + ticket tagger: -78% spend</span>
            <span>RAG knowledge assistant: -61% spend</span>
            <span>Code review agent: -44% spend</span>
          </div>
        </section>

        {/* Step 1: Plain-English Intake */}
        <section
          aria-label="Plain-English Workload Intake"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Bot className="h-4 w-4 text-slate-700" aria-hidden="true" />
                Step 1: Describe your workload in plain English (optional AI
                shortcut)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                AI is used <strong>only</strong> to pre-fill the form fields
                below—every dollar figure is calculated by deterministic code.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={simulateAiOff}
                onChange={(e) => setSimulateAiOff(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              Simulate AI turned off
            </label>
          </div>

          <form onSubmit={handleAiIntake} className="mt-4 space-y-3">
            <div>
              <label htmlFor="plain-english-input" className="sr-only">
                Plain-English workload description
              </label>
              <textarea
                id="plain-english-input"
                rows={3}
                maxLength={2000}
                value={plainText}
                onChange={(e) => setPlainText(e.target.value)}
                placeholder="Example: We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                <span>Max 2,000 characters · Daily global AI safety cap: $5/day</span>
                <span className="tabular-nums">{plainText.length}/2000</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={parsingAi}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {parsingAi ? "Extracting fields..." : "Extract Workload Fields"}
              </button>
              <button
                type="button"
                onClick={resetToExample}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Load Support + Tagging Example
              </button>
              <button
                type="button"
                onClick={loadAlreadyLeanPreset}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Load Already-Lean Example
              </button>
            </div>
          </form>

          {intakeNotice && (
            <div
              role="status"
              className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                intakeNotice.type === "review"
                  ? "border-amber-200 bg-amber-50 text-amber-950"
                  : "border-slate-200 bg-slate-100 text-slate-800"
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{intakeNotice.message}</p>
            </div>
          )}
        </section>

        {/* Step 2: Structured Workload Form (Review & Edit) */}
        <section
          aria-label="Workload Configuration Form"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Step 2: Review &amp; edit workload lines
              </h2>
              <p className="text-xs text-slate-600">
                Changes auto-save in your browser across page reloads.
              </p>
            </div>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Workload Line
            </button>
          </div>

          <div className="space-y-4">
            {lines.map((line, index) => {
              const inferred = new Set(line.inferredFields ?? []);
              const providerModels = getModelsByProvider(line.provider);

              return (
                <div
                  key={line.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-1 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                        {index + 1}
                      </span>
                      <label htmlFor={`label-${line.id}`} className="sr-only">
                        Workload line name
                      </label>
                      <input
                        id={`label-${line.id}`}
                        type="text"
                        value={line.label}
                        maxLength={80}
                        onChange={(e) =>
                          updateLine(line.id, { label: e.target.value })
                        }
                        className="w-full max-w-xs rounded-md border border-transparent px-2 py-1 text-sm font-bold text-slate-900 hover:border-slate-200 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        aria-label={`Remove ${line.label}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label
                        htmlFor={`provider-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Current Provider
                        <InferredBadge show={inferred.has("provider")} />
                      </label>
                      <select
                        id={`provider-${line.id}`}
                        value={line.provider}
                        onChange={(e) =>
                          updateLine(line.id, {
                            provider: e.target.value as ProviderId,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      >
                        {PROVIDERS.map((p) => (
                          <option key={p} value={p}>
                            {PROVIDER_META[p].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`model-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Current Model
                        <InferredBadge show={inferred.has("modelId")} />
                      </label>
                      <select
                        id={`model-${line.id}`}
                        value={line.modelId}
                        onChange={(e) =>
                          updateLine(line.id, { modelId: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (${m.inputPer1M}/${m.outputPer1M})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`task-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Task Type
                        <InferredBadge show={inferred.has("taskType")} />
                      </label>
                      <select
                        id={`task-${line.id}`}
                        value={line.taskType}
                        onChange={(e) =>
                          updateLine(line.id, {
                            taskType: e.target.value as TaskType,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      >
                        {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map(
                          (t) => (
                            <option key={t} value={t}>
                              {TASK_TYPE_LABELS[t]}
                            </option>
                          ),
                        )}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`quality-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Quality Requirement
                        <InferredBadge
                          show={inferred.has("qualityRequirement")}
                        />
                      </label>
                      <select
                        id={`quality-${line.id}`}
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateLine(line.id, {
                            qualityRequirement: e.target
                              .value as QualityRequirement,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      >
                        <option value="must_stay_frontier">
                          Must stay frontier
                        </option>
                        <option value="good_enough">Good enough is fine</option>
                        <option value="cheapest_that_works">
                          Cheapest that works
                        </option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`reqs-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Requests / Month
                        <InferredBadge
                          show={inferred.has("requestsPerMonth")}
                        />
                      </label>
                      <input
                        id={`reqs-${line.id}`}
                        type="number"
                        min={1}
                        max={1_000_000_000}
                        value={line.requestsPerMonth}
                        onChange={(e) =>
                          updateLine(line.id, {
                            requestsPerMonth: Math.max(
                              1,
                              Number(e.target.value) || 1,
                            ),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`in-tok-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Avg Input Tokens / Req
                        <InferredBadge show={inferred.has("avgInputTokens")} />
                      </label>
                      <input
                        id={`in-tok-${line.id}`}
                        type="number"
                        min={1}
                        max={1_000_000}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateLine(line.id, {
                            avgInputTokens: Math.max(
                              1,
                              Number(e.target.value) || 1,
                            ),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`out-tok-${line.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Avg Output Tokens / Req
                        <InferredBadge show={inferred.has("avgOutputTokens")} />
                      </label>
                      <input
                        id={`out-tok-${line.id}`}
                        type="number"
                        min={1}
                        max={200_000}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(line.id, {
                            avgOutputTokens: Math.max(
                              1,
                              Number(e.target.value) || 1,
                            ),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-3 sm:col-span-2 lg:col-span-1">
                      <div>
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`prefix-${line.id}`}
                            className="text-xs font-semibold text-slate-700"
                          >
                            Repeated Prefix
                            <InferredBadge
                              show={inferred.has("repeatedPrefixShare")}
                            />
                          </label>
                          <span className="text-xs font-semibold text-slate-800 tabular-nums">
                            {Math.round(line.repeatedPrefixShare * 100)}%
                          </span>
                        </div>
                        <input
                          id={`prefix-${line.id}`}
                          type="range"
                          min={0}
                          max={95}
                          step={5}
                          value={Math.round(line.repeatedPrefixShare * 100)}
                          onChange={(e) =>
                            updateLine(line.id, {
                              repeatedPrefixShare: Number(e.target.value) / 100,
                            })
                          }
                          className="mt-1.5 w-full accent-slate-900"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`batch-${line.id}`}
                            className="text-xs font-semibold text-slate-700"
                          >
                            Can Wait 24h (Batch)
                            <InferredBadge
                              show={inferred.has("batchEligibleShare")}
                            />
                          </label>
                          <span className="text-xs font-semibold text-slate-800 tabular-nums">
                            {Math.round(line.batchEligibleShare * 100)}%
                          </span>
                        </div>
                        <input
                          id={`batch-${line.id}`}
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={Math.round(line.batchEligibleShare * 100)}
                          onChange={(e) =>
                            updateLine(line.id, {
                              batchEligibleShare: Number(e.target.value) / 100,
                            })
                          }
                          className="mt-1.5 w-full accent-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleCalculate}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Calculate Savings Breakdown
            </button>
            <p className="text-xs text-slate-600">
              Instant results · Email is optional and only asked after you see
              your numbers.
            </p>
          </div>
        </section>

        {/* Results & Lead Capture */}
        <div id="results-anchor" className="space-y-6">
          {report && (
            <>
              <ReportView report={report} workload={lines} />
              <LeadCaptureCard workload={lines} report={report} />
            </>
          )}
        </div>

        {/* FAQ */}
        <section
          id="faq"
          aria-label="Frequently Asked Questions"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-lg font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="mt-4 divide-y divide-slate-100">
            {[
              {
                q: "Is my data stored?",
                a: "Your workload form stays in your browser's localStorage unless you explicitly submit your email to save and share a report. When you save a report, your email and company name are stored privately for delivery and never exposed on public /r/[id] share links.",
              },
              {
                q: "How accurate is this?",
                a: "Every per-token rate, cache discount, and batch rule is traced to official provider pricing pages (verified December 18, 2026) and computed deterministically with zero LLM guesswork. Real-world savings depend on your actual cache hit rate (assumed 92% for repeated prefixes) and prompt complexity mix.",
              },
              {
                q: "How do you avoid double-counting caching and model downgrades?",
                a: "Levers run in strict sequential order: (1) Model Downgrade, (2) Smart Routing on the remaining primary spend, (3) Prompt Caching on the active target model(s)—never on the replaced expensive model—and (4) Batch API discounts respecting provider stacking rules.",
              },
              {
                q: "Do I have to use Meterline to get these savings?",
                a: "No. Self-serve savings (downgrades, prompt caching, and batch APIs) are 100% yours to implement directly with your providers. Meterline adds a flat 20% committed-capacity discount and managed complexity routing on top.",
              },
              {
                q: "What happens if the AI intake fails or hits its daily budget?",
                a: "TokenTrim immediately falls back to the manual workload builder with a clear message. All cost math is deterministic TypeScript and continues working with AI completely turned off.",
              },
            ].map((item) => (
              <details key={item.q} className="group py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2 text-sm text-slate-600">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
