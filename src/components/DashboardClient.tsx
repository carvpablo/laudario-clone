"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDateBR, formatDateTimeBR, STATUS_LABELS } from "@/lib/utils";

export interface ReportSummary {
  id: string;
  status: "DRAFT" | "FINALIZED" | "AMENDED";
  examDate: string;
  updatedAt: string;
  verificationCode: string | null;
  patientName: string;
  templateTitle: string;
  modality: string;
  doctorName: string;
}

export function DashboardClient({
  reports,
  counts,
  showDoctorColumn,
}: {
  reports: ReportSummary[];
  counts: { drafts: number; finalized: number; patients: number };
  showDoctorColumn: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "DRAFT" | "FINALIZED" | "AMENDED">("ALL");
  const [query, setQuery] = useState("");

  const filtered = reports.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.patientName.toLowerCase().includes(q) ||
      r.templateTitle.toLowerCase().includes(q) ||
      (r.verificationCode ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Laudos</h1>
          <p className="text-sm text-slate-500">Emissão rápida com cálculos determinísticos e validação por QR Code</p>
        </div>
        <Link
          href="/laudos/novo"
          className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-sky-800"
        >
          + Novo Laudo
        </Link>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium uppercase text-slate-500">Rascunhos abertos</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">{counts.drafts}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium uppercase text-slate-500">Laudos finalizados</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{counts.finalized}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium uppercase text-slate-500">Pacientes cadastrados</div>
          <div className="mt-1 text-2xl font-bold text-sky-800">{counts.patients}</div>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Buscar por paciente, exame ou código..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-sm rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
        />
        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white p-1 text-xs">
          {(["ALL", "DRAFT", "FINALIZED", "AMENDED"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                statusFilter === s ? "bg-sky-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {s === "ALL" ? "Todos" : STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Paciente</th>
              <th className="px-4 py-3">Exame</th>
              {showDoctorColumn && <th className="px-4 py-3">Médico</th>}
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={showDoctorColumn ? 6 : 5} className="px-4 py-10 text-center text-slate-500">
                  Nenhum laudo encontrado.{" "}
                  <Link href="/laudos/novo" className="font-medium text-sky-700 hover:underline">
                    Criar primeiro laudo
                  </Link>
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div>{r.patientName}</div>
                    {r.verificationCode && (
                      <div className="font-mono text-[11px] text-slate-400">{r.verificationCode}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {r.modality}
                    </span>
                    {r.templateTitle}
                  </td>
                  {showDoctorColumn && <td className="px-4 py-3 text-slate-600 text-xs">{r.doctorName}</td>}
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{formatDateBR(r.examDate)}</div>
                    <div className="text-[11px] text-slate-400">Atual. {formatDateTimeBR(r.updatedAt)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.status === "DRAFT"
                          ? "bg-amber-100 text-amber-800"
                          : r.status === "FINALIZED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {STATUS_LABELS[r.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <Link
                      href={`/laudos/${r.id}`}
                      className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {r.status === "DRAFT" ? "Editar" : "Visualizar"}
                    </Link>
                    {r.status !== "DRAFT" && (
                      <a
                        href={`/api/reports/${r.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100"
                      >
                        PDF
                      </a>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
