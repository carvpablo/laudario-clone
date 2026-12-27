import "server-only";
import { createHash, randomBytes } from "node:crypto";
import QRCode from "qrcode";

/** Gera um código de verificação legível (ex.: LDM-A7K9-4P2X). */
export function generateVerificationCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O/1/I
  const bytes = randomBytes(12);
  let raw = "";
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

/** Calcula hash SHA-256 determinístico do snapshot do laudo finalizado. */
export function computeReportHash(payload: {
  reportId: string;
  patientId: string;
  doctorId: string;
  templateSlug: string;
  templateVersion: number;
  examDate: string;
  renderedHtml: string;
  conclusionText: string;
  finalizedAtIso: string;
}): string {
  const canonical = JSON.stringify({
    reportId: payload.reportId,
    patientId: payload.patientId,
    doctorId: payload.doctorId,
    templateSlug: payload.templateSlug,
    templateVersion: payload.templateVersion,
    examDate: payload.examDate,
    renderedHtml: payload.renderedHtml,
    conclusionText: payload.conclusionText,
    finalizedAtIso: payload.finalizedAtIso,
  });
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

export function verificationUrl(code: string): string {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/validar/${encodeURIComponent(code)}`;
}

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 180,
  });
}
