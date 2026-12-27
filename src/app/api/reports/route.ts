import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { buildDefaultAnswers } from "@/lib/engine/validation";
import { computeCalculations } from "@/lib/engine/calculations";
import type { TemplateSchema } from "@/lib/engine/types";
import type { Prisma } from "@/generated/prisma/client";
import { calcAgeYears, formatDateISO } from "@/lib/utils";

const createReportSchema = z.object({
  patientId: z.string().uuid("Paciente inválido"),
  templateId: z.string().uuid("Modelo de exame inválido"),
  doctorId: z.string().uuid("Médico responsável inválido").optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data do exame inválida").optional(),
});

export async function GET(request: Request) {
  try {
    const user = await assertUser();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim() || "";

    const reports = await prisma.report.findMany({
      where: {
        ...(user.role === "DOCTOR" ? { doctorId: user.id } : {}),
        ...(status && ["DRAFT", "FINALIZED", "AMENDED"].includes(status)
          ? { status: status as "DRAFT" | "FINALIZED" | "AMENDED" }
          : {}),
        ...(q
          ? {
              OR: [
                { patient: { fullName: { contains: q, mode: "insensitive" } } },
                { template: { title: { contains: q, mode: "insensitive" } } },
                { verificationCode: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
      include: {
        patient: { select: { id: true, fullName: true, birthDate: true, biologicalSex: true } },
        template: { select: { id: true, slug: true, title: true, modality: true } },
        doctor: { select: { id: true, name: true, crm: true, crmUf: true } },
      },
    });

    return NextResponse.json({ reports });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[GET /api/reports]", err);
    return NextResponse.json({ error: "Erro ao listar laudos" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await assertUser();
    const body = await request.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    const { patientId, templateId, examDate } = parsed.data;
    // Médico logado sempre cria o laudo sob sua própria responsabilidade
    if (user.role === "DOCTOR" && parsed.data.doctorId && parsed.data.doctorId !== user.id) {
      return NextResponse.json(
        { error: "Um médico só pode criar laudos sob sua própria responsabilidade" },
        { status: 403 },
      );
    }
    const doctorId = user.role === "DOCTOR" ? user.id : parsed.data.doctorId;
    if (!doctorId) {
      return NextResponse.json({ error: "Selecione o médico responsável pelo laudo" }, { status: 400 });
    }

    const [patient, template, doctor] = await Promise.all([
      prisma.patient.findUnique({ where: { id: patientId } }),
      prisma.examTemplate.findUnique({ where: { id: templateId } }),
      prisma.user.findUnique({ where: { id: doctorId } }),
    ]);

    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });
    if (!template || !template.isActive) return NextResponse.json({ error: "Modelo de exame indisponível" }, { status: 404 });
    if (!doctor || !doctor.isActive || doctor.role !== "DOCTOR") {
      return NextResponse.json({ error: "Médico responsável inválido (deve ter perfil Médico ativo)" }, { status: 400 });
    }

    const examIso = examDate ?? formatDateISO(new Date());
    const schema = template.schemaJson as unknown as TemplateSchema;
    const defaults = buildDefaultAnswers(schema);
    const calculations = computeCalculations(schema, defaults, {
      examDate: examIso,
      patientSex: patient.biologicalSex,
      patientAgeYears: calcAgeYears(patient.birthDate, examIso),
    });

    const report = await prisma.report.create({
      data: {
        patientId: patient.id,
        templateId: template.id,
        templateVersion: template.version,
        doctorId: doctor.id,
        createdById: user.id,
        status: "DRAFT",
        examDate: new Date(`${examIso}T00:00:00Z`),
        answersJson: defaults as unknown as Prisma.InputJsonValue,
        calculationsJson: calculations as unknown as Prisma.InputJsonValue,
      },
    });

    await logAudit({
      userId: user.id,
      action: "REPORT_CREATE",
      entityType: "report",
      entityId: report.id,
      metadata: { templateSlug: template.slug, patientId: patient.id },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[POST /api/reports]", err);
    return NextResponse.json({ error: "Erro ao criar rascunho de laudo" }, { status: 500 });
  }
}
