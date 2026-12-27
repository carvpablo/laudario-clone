import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { createSession } from "@/lib/server/session";
import { logAudit } from "@/lib/server/audit";

const loginSchema = z.object({
  email: z.string().trim().email("E-mail inválido"),
  password: z.string().min(1, "Informe a senha"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      await logAudit({ userId: null, action: "LOGIN_FAILED", entityType: "user", metadata: { reason: "not_found_or_inactive" } });
      return NextResponse.json({ error: "Credenciais inválidas" }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      await logAudit({ userId: user.id, action: "LOGIN_FAILED", entityType: "user", entityId: user.id, metadata: { reason: "wrong_password" } });
      return NextResponse.json({ error: "Credenciais inválidas" }, { status: 401 });
    }

    await createSession({ userId: user.id, role: user.role, name: user.name });
    await logAudit({ userId: user.id, action: "LOGIN", entityType: "user", entityId: user.id });

    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error("[auth/login]", err);
    return NextResponse.json({ error: "Erro interno ao autenticar" }, { status: 500 });
  }
}
