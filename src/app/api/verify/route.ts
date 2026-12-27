import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { logAudit } from "@/lib/server/audit";
import { formatDateBR, formatDateISO, formatDateTimeBR, maskPatientName, onlyDigits } from "@/lib/utils";

const verifySchema = z.object({
  code: z.string().trim().min(6, "Informe o código de verificação").max(32),
  /** Segundo fator obrigatório (LGPD): data de nascimento (AAAA-MM-DD) ou 4 últimos dígitos do CPF. */
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  cpfLast4: z.string().regex(/^\d{4}$/).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Informe o código e a data de nascimento ou os 4 últimos dígitos do CPF." }, { status: 400 });
    }

    const { code, birthDate, cpfLast4 } = parsed.data;
    if (!birthDate && !cpfLast4) {
      return NextResponse.json(
        { error: "Por segurança (LGPD), informe a data de nascimento ou os 4 últimos dígitos do CPF do paciente." },
        { status: 400 },
      );
    }

    const normalizedCode = code.toUpperCase().trim();
    const report = await prisma.report.findUnique({
      where: { verificationCode: normalizedCode },
      include: {
        patient: { select: { fullName: true, birthDate: true, cpf: true } },
        template: { select: { title: true, modality: true } },
        doctor: { select: { name: true, crm: true, crmUf: true, rqe: true } },
      },
    });

    if (!report || report.status === "DRAFT") {
      await logAudit({
        userId: null,
        action: "REPORT_VERIFY_FAILED",
        entityType: "report",
        metadata: { reason: "not_found", code: normalizedCode },
      });
      return NextResponse.json({ error: "Código não encontrado ou dados de verificação não conferem." }, { status: 404 });
    }

    const patientBirthIso = formatDateISO(report.patient.birthDate);
    const patientCpfDigits = report.patient.cpf ? onlyDigits(report.patient.cpf) : null;

    const birthOk = birthDate ? birthDate === patientBirthIso : false;
    const cpfOk = cpfLast4 && patientCpfDigits ? patientCpfDigits.endsWith(cpfLast4) : false;

    if (!birthOk && !cpfOk) {
      await logAudit({
        userId: null,
        action: "REPORT_VERIFY_FAILED",
        entityType: "report",
        entityId: report.id,
        metadata: { reason: "second_factor_mismatch" },
      });
      return NextResponse.json({ error: "Código não encontrado ou dados de verificação não conferem." }, { status: 404 });
    }

    await logAudit({
      userId: null,
      action: "REPORT_VERIFY",
      entityType: "report",
      entityId: report.id,
    });

    return NextResponse.json({
      valid: true,
      report: {
        verificationCode: report.verificationCode,
        status: report.status,
        examTitle: report.template.title,
        modality: report.template.modality,
        examDate: formatDateBR(report.examDate),
        finalizedAt: formatDateTimeBR(report.finalizedAt),
        contentHash: report.contentHash,
        patientMasked: maskPatientName(report.patient.fullName),
        doctor: {
          name: report.doctor.name,
          crm: report.doctor.crm,
          crmUf: report.doctor.crmUf,
          rqe: report.doctor.rqe,
        },
        conclusionText: report.conclusionText,
      },
    });
  } catch (err) {
    console.error("[POST /api/verify]", err);
    return NextResponse.json({ error: "Erro ao verificar autenticidade" }, { status: 500 });
  }
}
