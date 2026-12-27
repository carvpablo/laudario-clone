import "server-only";
import { headers } from "next/headers";
import { isIP } from "node:net";
import { prisma } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export type AuditAction =
  | "LOGIN"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "USER_CREATE"
  | "USER_UPDATE"
  | "PATIENT_CREATE"
  | "PATIENT_UPDATE"
  | "PATIENT_VIEW"
  | "REPORT_CREATE"
  | "REPORT_UPDATE"
  | "REPORT_VIEW"
  | "REPORT_DELETE"
  | "REPORT_FINALIZE"
  | "REPORT_AMEND"
  | "PDF_DOWNLOAD"
  | "REPORT_VERIFY"
  | "REPORT_VERIFY_FAILED";

export type AuditEntity = "user" | "patient" | "report";

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

async function clientIp(): Promise<string | null> {
  try {
    const h = await headers();
    const raw = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
    if (!raw) return null;
    const ip = raw.replace(/^::ffff:/, "");
    return isIP(ip) ? ip : null;
  } catch {
    return null;
  }
}

/**
 * Registra um evento de auditoria (LGPD). Nunca grave dados clínicos ou
 * pessoais no metadata — apenas identificadores e informações operacionais.
 */
export async function logAudit(params: {
  userId: string | null;
  action: AuditAction;
  entityType: AuditEntity;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? NIL_UUID,
        ipAddress: await clientIp(),
        metadataJson: params.metadata,
      },
    });
  } catch (err) {
    // Falha de auditoria não deve derrubar a operação, mas precisa ser visível.
    console.error("[audit] falha ao registrar evento", params.action, err);
  }
}
