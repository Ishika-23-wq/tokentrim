import { NextResponse } from "next/server";
import { getPublicReportById } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const record = await getPublicReportById(id);
  if (!record) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }
  // Explicitly return only public-safe fields (no email, no companyName)
  return NextResponse.json(record, { status: 200 });
}
