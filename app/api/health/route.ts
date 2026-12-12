import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ ok: true, status: "healthy", llm: false, timestamp: new Date().toISOString() }, { status: 200 });
}
