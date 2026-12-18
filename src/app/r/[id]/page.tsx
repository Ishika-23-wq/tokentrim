import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Share2 } from "lucide-react";
import { ReportView } from "@/components/ReportView";
import { getPublicReportById } from "@/lib/db";

export const dynamic = "force-dynamic";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const record = await getPublicReportById(id);
  if (!record) {
    return { title: "Report Not Found — TokenTrim" };
  }

  const {
    currentMonthlyCost,
    withMeterlineAnnualSavings,
    selfServeAnnualSavings,
  } = record.report.totals;

  const title = `Save $${Math.round(withMeterlineAnnualSavings).toLocaleString()}/yr on LLM APIs — TokenTrim Report`;
  const description = `Current spend: $${Math.round(currentMonthlyCost).toLocaleString()}/mo. Self-serve savings: $${Math.round(selfServeAnnualSavings).toLocaleString()}/yr (up to $${Math.round(withMeterlineAnnualSavings).toLocaleString()}/yr with Meterline).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      images: [
        {
          url: `/r/${id}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/r/${id}/opengraph-image`],
    },
  };
}

export default async function PublicReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const record = await getPublicReportById(id);

  if (!record) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Run Your Own Audit on TokenTrim
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            Public Report · Private info stripped
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <ReportView
          report={record.report}
          workload={record.workload}
          isPublicView
        />

        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Want to audit your own LLM bill?
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Paste your workload in plain English and get a breakdown in under
              60 seconds.
            </p>
          </div>
          <Link
            href="/"
            className="shrink-0 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Calculate My Savings
          </Link>
        </div>
      </main>
    </div>
  );
}
