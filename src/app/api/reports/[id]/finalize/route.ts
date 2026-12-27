import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { parseAnswers, validateAnswers } from "@/lib/engine/validation";
import { renderReport } from "@/lib/engine/render";
import { computeReportHash, generateQrDataUrl, generateVerificationCode, verificationUrl } from "@/lib/server/finalize";
import { buildDocumentHtml } from "@/lib/server/document";
import { htmlToPdf } from "@/lib/server/pdf";
import { putObject } from "@/lib/server/storage";
import type { TemplateSchema, TextRules } from "@/lib/engine/types";
import type { Prisma } from "@/generated/prisma/client";
import { calcAgeYears, formatDateISO, formatDateTimeBR } from "@/lib/utils";

const finalizeBodySchema = z.object({
  answers: z.record(z.string(), z.unknown()).optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    // Somente o próprio médico responsável pelo laudo pode assiná-lo/finalizá-lo
    const user = await assertUser(["DOCTOR"]);
    const { id } = await ctx.params;

    const report = await prisma.report.findUnique({
      where: { id },
      include: { patient: true, template: true, doctor: true },
    });
    if (!report) return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });
    if (report.doctorId !== user.id) {
      return NextResponse.json(
        { error: "Somente o médico responsável por este laudo pode finalizá-lo" },
        { status: 403 },
      );
    }
    if (report.status !== "DRAFT") {
      return NextResponse.json({ error: "Este laudo já foi finalizado" }, { status: 409 });
    }

    let bodyRaw: unknown = {};
    try {
      bodyRaw = await request.json();
    } catch {
      bodyRaw = {};
    }
    const parsedBody = finalizeBodySchema.safeParse(bodyRaw);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
    }

    const schema = report.template.schemaJson as unknown as TemplateSchema;
    const textRules = report.template.textRulesJson as unknown as TextRules;
    const rawAnswers = parsedBody.data.answers ?? (report.answersJson as Record<string, unknown>);

    let cleanAnswers;
    try {
      cleanAnswers = parseAnswers(schema, rawAnswers);
    } catch {
      return NextResponse.json({ error: "Tipos inválidos nas respostas do formulário" }, { status: 400 });
    }

    const examIso = parsedBody.data.examDate ?? formatDateISO(report.examDate);
    const reportCtx = {
      examDate: examIso,
      patientSex: report.patient.biologicalSex,
      patientAgeYears: calcAgeYears(report.patient.birthDate, examIso),
    };

    // Validação estrita no servidor: impede finalizar com campos obrigatórios faltando ou fora dos limites
    const issues = validateAnswers(schema, cleanAnswers, { strict: true, ctx: reportCtx });
    const errors = issues.filter((i) => i.level === "error");
    if (errors.length > 0) {
      return NextResponse.json(
        { error: "Corrija os campos obrigatórios antes de finalizar", issues: errors },
        { status: 422 },
      );
    }

    // Recalcula escores e renderiza HTML no servidor (fonte de verdade)
    const rendered = renderReport(
      { title: report.template.title, schema, textRules },
      cleanAnswers,
      reportCtx,
    );

    const finalizedAt = new Date();
    const finalizedAtIso = finalizedAt.toISOString();
    const code = generateVerificationCode();
    const hash = computeReportHash({
      reportId: report.id,
      patientId: report.patientId,
      doctorId: report.doctorId,
      templateSlug: report.template.slug,
      templateVersion: report.templateVersion,
      examDate: examIso,
      renderedHtml: rendered.html,
      conclusionText: rendered.conclusionText,
      finalizedAtIso,
    });

    const url = verificationUrl(code);
    const qrDataUrl = await generateQrDataUrl(url);

    const fullHtml = buildDocumentHtml({
      bodyHtml: rendered.html,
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
        code,
        url,
        qrDataUrl,
        hash,
        finalizedAt: formatDateTimeBR(finalizedAt),
      },
    });

    // Gera PDF e grava em storage privado imutável
    let pdfStorageKey: string | null = null;
    try {
      const pdfBytes = await htmlToPdf(fullHtml);
      const key = `reports/${examIso.slice(0, 7)}/${report.id}-${hash.slice(0, 12)}.pdf`;
      pdfStorageKey = await putObject(key, pdfBytes);
    } catch (pdfErr) {
      console.error("[finalize] falha ao gerar PDF (verifique PDF_BROWSER_CHANNEL/PATH):", pdfErr);
      return NextResponse.json(
        { error: "Falha ao gerar o PDF do laudo. Verifique se o navegador headless (Edge/Chrome) está disponível." },
        { status: 500 },
      );
    }

    const updated = await prisma.report.update({
      where: { id: report.id },
      data: {
        status: "FINALIZED",
        examDate: new Date(`${examIso}T00:00:00Z`),
        answersJson: cleanAnswers as unknown as Prisma.InputJsonValue,
        calculationsJson: rendered.calculations as unknown as Prisma.InputJsonValue,
        templateSnapshot: {
          slug: report.template.slug,
          title: report.template.title,
          version: report.templateVersion,
          schema,
          textRules,
        } as unknown as Prisma.InputJsonValue,
        renderedHtml: rendered.html,
        conclusionText: rendered.conclusionText,
        pdfStorageKey,
        contentHash: hash,
        verificationCode: code,
        finalizedAt,
      },
    });

    await logAudit({
      userId: user.id,
      action: "REPORT_FINALIZE",
      entityType: "report",
      entityId: updated.id,
      metadata: { verificationCode: code, contentHash: hash, pdfStorageKey },
    });

    return NextResponse.json({ report: updated });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[POST /api/reports/[id]/finalize]", err);
    return NextResponse.json({ error: "Erro interno ao finalizar laudo" }, { status: 500 });
  }
}
