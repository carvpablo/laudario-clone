import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { AppShell } from "@/components/AppShell";
import { formatDateTimeBR } from "@/lib/utils";

export default async function AuditoriaPage() {
  const user = await requireUser(["ADMIN"]);

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 150,
    include: {
      user: { select: { name: true, email: true, role: true } },
    },
  });

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Logs de Auditoria (LGPD)</h1>
          <p className="text-sm text-slate-500">
            Últimos {logs.length} eventos registrados no sistema (acessos, emissões, downloads e validações).
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Data / Hora</th>
                <th className="px-4 py-3">Ação</th>
                <th className="px-4 py-3">Usuário</th>
                <th className="px-4 py-3">Entidade</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Nenhum evento registrado ainda.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id.toString()} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                      {formatDateTimeBR(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-medium text-slate-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {log.user ? `${log.user.name} (${log.user.role})` : "Público / Anônimo"}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">
                      {log.entityType}:{log.entityId.slice(0, 8)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{log.ipAddress ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
