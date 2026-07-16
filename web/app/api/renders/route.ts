import { NextResponse } from "next/server";
import { listAllRenders } from "@/lib/engineBridge/renders";

export async function GET() {
  return NextResponse.json({ renders: listAllRenders() });
}
