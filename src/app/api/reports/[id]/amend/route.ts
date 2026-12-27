import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { escapeHtml } from "@/lib/engine/render";
import { computeReportHash, generateQrDataUrl, verificationUrl } from "@/lib/server/finalize";
import { buildDocumentHtml } from "@/lib/server/document";
import { htmlToPdf } from "@/lib/server/pdf";
import { putObject } from "@/lib/server/storage";
import { formatDateISO, formatDateTimeBR } from "@/lib/utils";

const amendSchema = z.object({
  reason: z.string().trim().min(5, "Informe o motivo da retificação (mínimo 5 caracteres)").max(1000),
  addendumText: z.string().trim().min(5, "Informe o texto do adendo/retificação").max(5000),
});

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    // Retificação médica só pode ser registrada por usuário com perfil Médico
    const user = await assertUser(["DOCTOR"]);
    const { id } = await ctx.params;

    const report = await prisma.report.findUnique({
      where: { id },
      include: { patient: true, template: true, doctor: true },
    });
    if (!report) return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });
    if (report.status === "DRAFT" || !report.renderedHtml || !report.verificationCode) {
      return NextResponse.json({ error: "Apenas laudos finalizados podem ser retificados" }, { status: 409 });
    }

    const body = await request.json();
    const parsed = amendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    const now = new Date();
    const previousHtml = report.renderedHtml;
    const addendumHtml = `\n<section class="report-section">
<h2>Retificação / Adendo (${escapeHtml(formatDateTimeBR(now))})</h2>
<p><strong>Motivo:</strong> ${escapeHtml(parsed.data.reason)}</p>
<p>${escapeHtml(parsed.data.addendumText).replace(/\n/g, "<br/>")}</p>
<p><small>Registrado por: ${escapeHtml(user.name)}${user.crm ? ` (CRM ${escapeHtml(user.crm)}${user.crmUf ? `/${escapeHtml(user.crmUf)}` : ""})` : ""}</small></p>
</section>`;
    const newHtml = previousHtml + addendumHtml;

    const examIso = formatDateISO(report.examDate);
    const newHash = computeReportHash({
      reportId: report.id,
      patientId: report.patientId,
      doctorId: report.doctorId,
      templateSlug: report.template.slug,
      templateVersion: report.templateVersion,
      examDate: examIso,
      renderedHtml: newHtml,
      conclusionText: report.conclusionText ?? "",
      finalizedAtIso: now.toISOString(),
    });

    const url = verificationUrl(report.verificationCode);
    const qrDataUrl = await generateQrDataUrl(url);
    const fullHtml = buildDocumentHtml({
      bodyHtml: newHtml,
      patient: {
        fullName: report.patient.fullName,
        birthDate: formatDateISO(report.patient.birthDate),
        sex: report.patient.biologicalSex,
      },
      examDate: examIso,
      doctor: {
        name: report.doctor.name,
        crm: report.doctor.crm,
        crmUf: report.doctor.crmUf,
        rqe: report.doctor.rqe,
      },
      verification: {
        code: report.verificationCode,
        url,
        qrDataUrl,
        hash: newHash,
        finalizedAt: `${formatDateTimeBR(report.finalizedAt)} (Retificado em ${formatDateTimeBR(now)})`,
      },
    });

    let newPdfKey = report.pdfStorageKey;
    try {
      const pdfBytes = await htmlToPdf(fullHtml);
      const key = `reports/${examIso.slice(0, 7)}/${report.id}-amend-${newHash.slice(0, 12)}.pdf`;
      newPdfKey = await putObject(key, pdfBytes);
    } catch (pdfErr) {
      console.error("[amend] erro ao regenerar PDF:", pdfErr);
      return NextResponse.json({ error: "Falha ao gerar PDF retificado" }, { status: 500 });
    }

    const [amendment, updated] = await prisma.$transaction([
      prisma.reportAmendment.create({
        data: {
          reportId: report.id,
          authorId: user.id,
          reason: parsed.data.reason,
          previousHtml,
          newHtml,
        },
      }),
      prisma.report.update({
        where: { id: report.id },
        data: {
          status: "AMENDED",
          renderedHtml: newHtml,
          contentHash: newHash,
          pdfStorageKey: newPdfKey,
        },
      }),
    ]);

    await logAudit({
      userId: user.id,
      action: "REPORT_AMEND",
      entityType: "report",
      entityId: report.id,
      metadata: { amendmentId: amendment.id, newHash },
    });

    return NextResponse.json({ report: updated, amendment });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[POST /api/reports/[id]/amend]", err);
    return NextResponse.json({ error: "Erro ao retificar laudo" }, { status: 500 });
  }
}
