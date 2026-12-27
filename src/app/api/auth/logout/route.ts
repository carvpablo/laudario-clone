import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { deleteSession } from "@/lib/server/session";
import { logAudit } from "@/lib/server/audit";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await logAudit({ userId: user.id, action: "LOGOUT", entityType: "user", entityId: user.id });
  }
  await deleteSession();
  return NextResponse.json({ ok: true });
}
