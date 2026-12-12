import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ ok: true, status: "healthy", llm: Boolean(process.env.ANTHROPIC_API_KEY), timestamp: new Date().toISOString() }, { status: 200 });
}
