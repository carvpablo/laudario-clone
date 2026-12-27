import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";

const userUpdateSchema = z.object({
  name: z.string().trim().min(3).max(150).optional(),
  role: z.enum(["ADMIN", "DOCTOR", "TYPIST"]).optional(),
  crm: z.string().trim().max(30).nullable().optional(),
  crmUf: z
    .string()
    .trim()
    .max(2)
    .nullable()
    .optional()
    .transform((v) => (v ? v.toUpperCase() : null)),
  rqe: z.string().trim().max(30).nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
});

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await assertUser(["ADMIN"]);
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = userUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    if (id === admin.id && parsed.data.isActive === false) {
      return NextResponse.json({ error: "Você não pode desativar sua própria conta" }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.role !== undefined) data.role = parsed.data.role;
    if (parsed.data.crm !== undefined) data.crm = parsed.data.crm || null;
    if (parsed.data.crmUf !== undefined) data.crmUf = parsed.data.crmUf || null;
    if (parsed.data.rqe !== undefined) data.rqe = parsed.data.rqe || null;
    if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
    if (parsed.data.password) data.passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const updated = await prisma.user.update({
      where: { id },
      data,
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
      action: "USER_UPDATE",
      entityType: "user",
      entityId: updated.id,
      metadata: { isActive: updated.isActive, role: updated.role },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[PATCH /api/users/[id]]", err);
    return NextResponse.json({ error: "Erro ao atualizar usuário" }, { status: 500 });
  }
}
