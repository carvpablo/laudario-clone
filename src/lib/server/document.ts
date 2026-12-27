import "server-only";
import { escapeHtml } from "@/lib/engine/render";

export interface DocumentData {
  bodyHtml: string;
  patient: { fullName: string; birthDate: string; sex: "M" | "F" | null };
  examDate: string; // yyyy-mm-dd
  doctor: { name: string; crm: string | null; crmUf: string | null; rqe: string | null };
  verification?: {
    code: string;
    url: string;
    qrDataUrl: string;
    hash: string;
    finalizedAt: string;
  };
  draft?: boolean;
}

export function clinicInfo() {
  return {
    name: process.env.CLINIC_NAME || "Clínica",
    address: process.env.CLINIC_ADDRESS || "",
    phone: process.env.CLINIC_PHONE || "",
  };
}

export function ageInYears(birthIso: string, atIso: string): number {
  const b = new Date(`${birthIso}T00:00:00Z`);
  const a = new Date(`${atIso}T00:00:00Z`);
  let age = a.getUTCFullYear() - b.getUTCFullYear();
  const m = a.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && a.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

function br(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export const REPORT_CSS = `
  @page { size: A4; margin: 18mm 16mm 22mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, Helvetica, sans-serif; color: #111; font-size: 11.5pt; line-height: 1.5; margin: 0; }
  .clinic { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1e3a5f; padding-bottom: 8px; margin-bottom: 14px; }
  .clinic h1 { font-size: 15pt; margin: 0; color: #1e3a5f; }
  .clinic small { color: #555; font-size: 9pt; }
  .patient { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 2px 16px; font-size: 10pt; background: #f4f6f9; padding: 8px 10px; border-radius: 4px; margin-bottom: 16px; }
  .patient b { color: #333; }
  .report-title { text-align: center; font-size: 13pt; text-transform: uppercase; letter-spacing: .5px; margin: 6px 0 14px; }
  .report-section h2, .report-conclusion h2 { font-size: 11pt; text-transform: uppercase; color: #1e3a5f; margin: 14px 0 4px; }
  .report-section p, .report-conclusion p { margin: 0 0 6px; text-align: justify; }
  .report-conclusion p { font-weight: 600; }
  .report-missing { background: #fde68a; padding: 0 2px; }
  .signature { margin-top: 40px; text-align: center; page-break-inside: avoid; }
  .signature .line { width: 260px; border-top: 1px solid #333; margin: 0 auto 4px; }
  .verify { margin-top: 28px; display: flex; gap: 12px; align-items: center; border-top: 1px solid #ccc; padding-top: 10px; font-size: 8.5pt; color: #444; page-break-inside: avoid; }
  .verify img { width: 84px; height: 84px; }
  .verify code { font-size: 8pt; word-break: break-all; }
  .draft-mark { position: fixed; top: 40%; left: 0; right: 0; text-align: center; font-size: 72pt; color: rgba(200,0,0,.12); transform: rotate(-25deg); pointer-events: none; }
`;

/** Documento HTML completo do laudo (usado no PDF e na impressão). */
export function buildDocumentHtml(d: DocumentData): string {
  const clinic = clinicInfo();
  const age = ageInYears(d.patient.birthDate, d.examDate);
  const sex = d.patient.sex === "F" ? "Feminino" : d.patient.sex === "M" ? "Masculino" : "—";
  const crm = d.doctor.crm ? `CRM ${escapeHtml(d.doctor.crm)}${d.doctor.crmUf ? `/${escapeHtml(d.doctor.crmUf)}` : ""}` : "";
  const rqe = d.doctor.rqe ? ` — RQE ${escapeHtml(d.doctor.rqe)}` : "";

  const verify = d.verification
    ? `<div class="verify">
        <img src="${d.verification.qrDataUrl}" alt="QR Code de validação" />
        <div>
          <div><b>Laudo assinado eletronicamente em ${escapeHtml(d.verification.finalizedAt)}</b></div>
          <div>Valide a autenticidade em <b>${escapeHtml(d.verification.url)}</b></div>
          <div>Código de verificação: <b>${escapeHtml(d.verification.code)}</b></div>
          <div>SHA-256: <code>${escapeHtml(d.verification.hash)}</code></div>
        </div>
      </div>`
    : "";

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>Laudo</title><style>${REPORT_CSS}</style></head>
<body>
  ${d.draft ? `<div class="draft-mark">RASCUNHO</div>` : ""}
  <header class="clinic">
    <div><h1>${escapeHtml(clinic.name)}</h1><small>${escapeHtml(clinic.address)}</small></div>
    <small>${escapeHtml(clinic.phone)}</small>
  </header>
  <div class="patient">
    <div><b>Paciente:</b> ${escapeHtml(d.patient.fullName)}</div>
    <div><b>Idade:</b> ${age} anos</div>
    <div><b>Sexo:</b> ${sex}</div>
    <div><b>Data do exame:</b> ${br(d.examDate)}</div>
    <div><b>Nascimento:</b> ${br(d.patient.birthDate)}</div>
    <div></div>
  </div>
  <main>${d.bodyHtml}</main>
  <div class="signature">
    <div class="line"></div>
    <div><b>${escapeHtml(d.doctor.name)}</b></div>
    <div>${crm}${rqe}</div>
  </div>
  ${verify}
</body></html>`;
}
