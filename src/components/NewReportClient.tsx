"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatCpf, formatDateBR } from "@/lib/utils";

interface DoctorOption {
  id: string;
  name: string;
  crm: string | null;
  crmUf: string | null;
}

interface Props {
  patients: { id: string; fullName: string; cpf: string | null; birthDate: string }[];
  templates: { id: string; slug: string; title: string; modality: string; version: number }[];
  doctors: DoctorOption[];
  lockedDoctor: DoctorOption | null;
  defaultPatientId?: string;
  defaultDoctorId?: string;
  todayIso: string;
}

export function NewReportClient({
  patients,
  templates,
  doctors,
  lockedDoctor,
  defaultPatientId,
  defaultDoctorId,
  todayIso,
}: Props) {
  const router = useRouter();
  const [patientFilter, setPatientFilter] = useState("");
  const [patientId, setPatientId] = useState(defaultPatientId || patients[0]?.id || "");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [doctorId, setDoctorId] = useState(lockedDoctor?.id || defaultDoctorId || doctors[0]?.id || "");
  const [examDate, setExamDate] = useState(todayIso);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visiblePatients = patients.filter((p) => {
    const q = patientFilter.trim().toLowerCase();
    if (!q) return true;
    return p.fullName.toLowerCase().includes(q) || (p.cpf ?? "").includes(q.replace(/\D/g, ""));
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!patientId || !templateId || !doctorId) {
      setError("Selecione o paciente, o modelo de exame e o médico responsável.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId, templateId, doctorId, examDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao iniciar laudo");
        return;
      }
      router.push(`/laudos/${data.report.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Novo Laudo</h1>
        <p className="text-sm text-slate-500">
          Selecione o paciente e o modelo de exame para abrir o editor em tela dividida.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        {/* Paciente */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-slate-800">1. Paciente *</label>
            <Link href="/pacientes" className="text-xs font-medium text-sky-700 hover:underline">
              + Cadastrar paciente
            </Link>
          </div>
          <input
            type="search"
            placeholder="Filtrar paciente por nome ou CPF..."
            value={patientFilter}
            onChange={(e) => setPatientFilter(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
          />
          <select
            required
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
          >
            <option value="">Selecione um paciente...</option>
            {visiblePatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} — Nasc. {formatDateBR(p.birthDate)}
                {p.cpf ? ` (${formatCpf(p.cpf)})` : ""}
              </option>
            ))}
          </select>
        </div>

        {/* Modelo de exame */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-800">2. Modelo de Exame *</label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {templates.map((t) => {
              const selected = templateId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplateId(t.id)}
                  className={`rounded-lg border p-3 text-left transition-all ${
                    selected
                      ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {t.modality}
                    </span>
                    <span className="text-[11px] text-slate-400">v{t.version}</span>
                  </div>
                  <div className="mt-1.5 text-sm font-medium text-slate-900">{t.title}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Médico e data */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-800">3. Médico responsável *</label>
            {lockedDoctor ? (
              <div className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                {lockedDoctor.name}
                {lockedDoctor.crm
                  ? ` (CRM ${lockedDoctor.crm}${lockedDoctor.crmUf ? `/${lockedDoctor.crmUf}` : ""})`
                  : ""}
              </div>
            ) : doctors.length === 0 ? (
              <div className="mt-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Nenhum médico ativo cadastrado. Cadastre um usuário com perfil Médico.
              </div>
            ) : (
              <select
                required
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                    {d.crm ? ` (CRM ${d.crm}${d.crmUf ? `/${d.crmUf}` : ""})` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800">4. Data do exame *</label>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Link
            href="/"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-sky-700 px-5 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
          >
            {submitting ? "Criando rascunho..." : "Iniciar Laudo"}
          </button>
        </div>
      </form>
    </div>
  );
}
