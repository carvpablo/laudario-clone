import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { isValidCpf, onlyDigits } from "@/lib/utils";

const patientCreateSchema = z.object({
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

export async function GET(request: Request) {
  try {
    await assertUser();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const digits = onlyDigits(q);

    const patients = await prisma.patient.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              ...(digits.length >= 3 ? [{ cpf: { contains: digits } }] : []),
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { _count: { select: { reports: true } } },
    });

    return NextResponse.json({ patients });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[GET /api/patients]", err);
    return NextResponse.json({ error: "Erro ao listar pacientes" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await assertUser();
    const body = await request.json();
    const parsed = patientCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    const { fullName, cpf, birthDate, biologicalSex, phone } = parsed.data;
    if (cpf) {
      const existing = await prisma.patient.findUnique({ where: { cpf } });
      if (existing) {
        return NextResponse.json({ error: "Já existe um paciente cadastrado com este CPF" }, { status: 409 });
      }
    }

    const patient = await prisma.patient.create({
      data: {
        fullName,
        cpf: cpf || null,
        birthDate: new Date(`${birthDate}T00:00:00Z`),
        biologicalSex: biologicalSex ?? null,
        phone: phone || null,
      },
    });

    await logAudit({
      userId: user.id,
      action: "PATIENT_CREATE",
      entityType: "patient",
      entityId: patient.id,
    });

    return NextResponse.json({ patient }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[POST /api/patients]", err);
    return NextResponse.json({ error: "Erro ao cadastrar paciente" }, { status: 500 });
  }
}
