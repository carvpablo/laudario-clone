"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { Role } from "@/generated/prisma/enums";

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    crm: string | null;
    crmUf: string | null;
  };
  children: React.ReactNode;
  fullWidth?: boolean;
}

const ROLE_BADGE: Record<Role, string> = {
  ADMIN: "Admin",
  DOCTOR: "Médico",
  TYPIST: "Digitador(a)",
};

export function AppShell({ user, children, fullWidth = false }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    { href: "/", label: "Laudos" },
    { href: "/pacientes", label: "Pacientes" },
    ...(user.role === "ADMIN"
      ? [
          { href: "/usuarios", label: "Usuários" },
          { href: "/auditoria", label: "Auditoria" },
        ]
      : []),
    { href: "/validar", label: "Validar QR" },
  ];

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-sky-700 text-xs font-bold text-white">
                LM
              </span>
              <span className="tracking-tight">Laudário</span>
            </Link>
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/" || pathname.startsWith("/laudos")
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-sky-50 text-sky-800"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/laudos/novo"
              className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white shadow-xs hover:bg-sky-800 transition-colors"
            >
              + Novo Laudo
            </Link>
            <div className="hidden sm:flex flex-col items-end leading-tight">
              <span className="text-xs font-medium text-slate-800">{user.name}</span>
              <span className="text-[11px] text-slate-500">
                {ROLE_BADGE[user.role]}
                {user.crm ? ` · CRM ${user.crm}${user.crmUf ? `/${user.crmUf}` : ""}` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              {loggingOut ? "..." : "Sair"}
            </button>
          </div>
        </div>
      </header>

      <main className={`flex-1 ${fullWidth ? "w-full" : "mx-auto w-full max-w-6xl px-4 py-6 sm:px-6"}`}>
        {children}
      </main>
    </div>
  );
}
