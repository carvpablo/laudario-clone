import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { readSession } from "./session";
import type { Role } from "@/generated/prisma/enums";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  crm: string | null;
  crmUf: string | null;
  rqe: string | null;
}

/** Data Access Layer: lê a sessão e confirma o usuário no banco (uma vez por request). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, crm: true, crmUf: true, rqe: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  const { isActive: _ignored, ...rest } = user;
  return rest;
});

/** Exige usuário autenticado (e opcionalmente um dos perfis). Redireciona caso contrário. */
export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/?erro=permissao");
  return user;
}

export class AuthError extends Error {
  constructor(
    message: string,
    public status: 401 | 403 = 401,
  ) {
    super(message);
  }
}

/** Versão para Server Actions / Route Handlers: lança em vez de redirecionar. */
export async function assertUser(roles?: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Não autenticado", 401);
  if (roles && !roles.includes(user.role)) throw new AuthError("Sem permissão para esta ação", 403);
  return user;
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  DOCTOR: "Médico",
  TYPIST: "Digitador(a)",
};
