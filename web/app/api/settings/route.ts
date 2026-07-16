import { NextRequest, NextResponse } from "next/server";
import { getSettings, saveSettings } from "@/lib/engineBridge/settings";

export async function GET() {
  // Never returns the key itself — only whether it's configured, so the Settings page can
  // show a status readout without ever exposing the secret to the browser.
  return NextResponse.json({ settings: getSettings(), geminiKeyConfigured: !!process.env.GEMINI_API_KEY });
}

export async function POST(req: NextRequest) {
  const patch = await req.json();
  const settings = saveSettings(patch);
  return NextResponse.json({ settings });
}
