import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";

const userCreateSchema = z.object({
  name: z.string().trim().min(3, "Nome deve ter ao menos 3 caracteres").max(150),
  email: z.string().trim().email("E-mail inválido").max(150),
  password: z.string().min(6, "Senha deve ter ao menos 6 caracteres").max(100),
  role: z.enum(["ADMIN", "DOCTOR", "TYPIST"]),
  crm: z.string().trim().max(30).nullable().optional(),
  crmUf: z
    .string()
    .trim()
    .max(2)
    .nullable()
    .optional()
    .transform((v) => (v ? v.toUpperCase() : null)),
  rqe: z.string().trim().max(30).nullable().optional(),
});

export async function GET() {
  try {
    await assertUser(["ADMIN"]);
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        crm: true,
        crmUf: true,
        rqe: true,
        isActive: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ users });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Erro ao listar usuários" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const admin = await assertUser(["ADMIN"]);
    const body = await request.json();
    const parsed = userCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: "Já existe um usuário com este e-mail" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role,
        crm: parsed.data.crm || null,
        crmUf: parsed.data.crmUf || null,
        rqe: parsed.data.rqe || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        crm: true,
        crmUf: true,
        rqe: true,
        isActive: true,
        createdAt: true,
      },
    });

    await logAudit({
      userId: admin.id,
      action: "USER_CREATE",
      entityType: "user",
      entityId: created.id,
      metadata: { role: created.role },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[POST /api/users]", err);
    return NextResponse.json({ error: "Erro ao criar usuário" }, { status: 500 });
  }
}
