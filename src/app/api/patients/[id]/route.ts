import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { isValidCpf, onlyDigits } from "@/lib/utils";

const patientUpdateSchema = z.object({
  fullName: z.string().trim().min(3, "Nome completo deve ter ao menos 3 caracteres").max(150),
  cpf: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? onlyDigits(v) : null))
    .refine((v) => v === null || isValidCpf(v), "CPF inválido"),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de nascimento inválida"),
  biologicalSex: z.enum(["M", "F"]).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
});

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await assertUser();
    const { id } = await ctx.params;
    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        reports: {
          orderBy: { examDate: "desc" },
          include: {
            template: { select: { title: true, slug: true, modality: true } },
            doctor: { select: { name: true, crm: true, crmUf: true } },
          },
        },
      },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    await logAudit({ userId: user.id, action: "PATIENT_VIEW", entityType: "patient", entityId: patient.id });
    return NextResponse.json({ patient });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Erro ao buscar paciente" }, { status: 500 });
  }
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await assertUser();
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = patientUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    const { fullName, cpf, birthDate, biologicalSex, phone } = parsed.data;
    if (cpf) {
      const conflict = await prisma.patient.findFirst({ where: { cpf, NOT: { id } } });
      if (conflict) {
        return NextResponse.json({ error: "Já existe outro paciente com este CPF" }, { status: 409 });
      }
    }

    const patient = await prisma.patient.update({
      where: { id },
      data: {
        fullName,
        cpf: cpf || null,
        birthDate: new Date(`${birthDate}T00:00:00Z`),
        biologicalSex: biologicalSex ?? null,
        phone: phone || null,
      },
    });

    await logAudit({ userId: user.id, action: "PATIENT_UPDATE", entityType: "patient", entityId: patient.id });
    return NextResponse.json({ patient });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[PATCH /api/patients/[id]]", err);
    return NextResponse.json({ error: "Erro ao atualizar paciente" }, { status: 500 });
  }
}
