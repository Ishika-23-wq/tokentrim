import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "TokenTrim by Meterline — Free LLM API Cost Optimizer",
  description:
    "Audit your OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Groq API spend in 60 seconds. See real downgrade, caching, batch, and routing savings.",
  openGraph: {
    title: "TokenTrim by Meterline — Cut Your LLM Bill, Not Quality",
    description:
      "Instant deterministic cost breakdown across 6 LLM providers: model downgrades, prompt caching, batch pricing, and smart routing.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim by Meterline — Free LLM API Cost Optimizer",
    description:
      "See how much you can save on LLM APIs with deterministic pricing math.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
