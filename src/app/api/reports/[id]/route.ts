import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { parseAnswers } from "@/lib/engine/validation";
import { computeCalculations } from "@/lib/engine/calculations";
import type { TemplateSchema } from "@/lib/engine/types";
import type { Prisma } from "@/generated/prisma/client";
import { calcAgeYears, formatDateISO } from "@/lib/utils";

const patchSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  doctorId: z.string().uuid().optional(),
});

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await assertUser();
    const { id } = await ctx.params;

    const report = await prisma.report.findUnique({
      where: { id },
      include: {
        patient: true,
        template: true,
        doctor: { select: { id: true, name: true, crm: true, crmUf: true, rqe: true } },
        createdBy: { select: { id: true, name: true, role: true } },
        amendments: {
          orderBy: { createdAt: "desc" },
          include: { author: { select: { id: true, name: true, crm: true, crmUf: true } } },
        },
      },
    });

    if (!report) return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });

    await logAudit({ userId: user.id, action: "REPORT_VIEW", entityType: "report", entityId: report.id });
    return NextResponse.json({ report });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Erro ao carregar laudo" }, { status: 500 });
  }
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await assertUser();
    const { id } = await ctx.params;

    const existing = await prisma.report.findUnique({
      where: { id },
      include: { patient: true, template: true },
    });
    if (!existing) return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });

    // Imutabilidade: laudos finalizados ou retificados nunca são sobrescritos diretamente
    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Laudos finalizados são imutáveis. Utilize a função de retificação/adendo." },
        { status: 409 },
      );
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Payload inválido" }, { status: 400 });
    }

    const schema = existing.template.schemaJson as unknown as TemplateSchema;
    let cleanAnswers;
    try {
      cleanAnswers = parseAnswers(schema, parsed.data.answers);
    } catch (zodErr) {
      return NextResponse.json({ error: "Tipos inválidos nas respostas do formulário", details: String(zodErr) }, { status: 400 });
    }

    const examIso = parsed.data.examDate ?? formatDateISO(existing.examDate);
    const calculations = computeCalculations(schema, cleanAnswers, {
      examDate: examIso,
      patientSex: existing.patient.biologicalSex,
      patientAgeYears: calcAgeYears(existing.patient.birthDate, examIso),
    });

    let nextDoctorId: string | undefined;
    if (parsed.data.doctorId && parsed.data.doctorId !== existing.doctorId) {
      if (user.role === "DOCTOR") {
        return NextResponse.json(
          { error: "Médicos não podem transferir a responsabilidade de um laudo para outro médico" },
          { status: 403 },
        );
      }
      const targetDoctor = await prisma.user.findUnique({ where: { id: parsed.data.doctorId } });
      if (!targetDoctor || !targetDoctor.isActive || targetDoctor.role !== "DOCTOR") {
        return NextResponse.json({ error: "Médico responsável inválido" }, { status: 400 });
      }
      nextDoctorId = targetDoctor.id;
    }

    const updated = await prisma.report.update({
      where: { id },
      data: {
        answersJson: cleanAnswers as unknown as Prisma.InputJsonValue,
        calculationsJson: calculations as unknown as Prisma.InputJsonValue,
        ...(parsed.data.examDate ? { examDate: new Date(`${parsed.data.examDate}T00:00:00Z`) } : {}),
        ...(nextDoctorId ? { doctorId: nextDoctorId } : {}),
      },
    });

    await logAudit({ userId: user.id, action: "REPORT_UPDATE", entityType: "report", entityId: updated.id });
    return NextResponse.json({ report: updated });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[PATCH /api/reports/[id]]", err);
    return NextResponse.json({ error: "Erro ao salvar rascunho" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await assertUser(["ADMIN", "DOCTOR"]);
    const { id } = await ctx.params;

    const existing = await prisma.report.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });
    if (existing.status !== "DRAFT") {
      return NextResponse.json({ error: "Apenas rascunhos podem ser excluídos" }, { status: 409 });
    }

    await prisma.report.delete({ where: { id } });
    await logAudit({ userId: user.id, action: "REPORT_DELETE", entityType: "report", entityId: id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Erro ao excluir rascunho" }, { status: 500 });
  }
}
