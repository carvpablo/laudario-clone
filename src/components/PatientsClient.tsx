"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { calcAgeYears, formatCpf, formatDateBR, formatDateISO } from "@/lib/utils";

export interface PatientItem {
  id: string;
  fullName: string;
  cpf: string | null;
  birthDate: string;
  biologicalSex: "M" | "F" | null;
  phone: string | null;
  reportCount: number;
}

export function PatientsClient({ initialPatients }: { initialPatients: PatientItem[] }) {
  const router = useRouter();
  const [patients, setPatients] = useState(initialPatients);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PatientItem | null>(null);

  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [biologicalSex, setBiologicalSex] = useState<"" | "M" | "F">("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = patients.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return p.fullName.toLowerCase().includes(q) || (p.cpf ?? "").includes(q.replace(/\D/g, ""));
  });

  function openNew() {
    setEditing(null);
    setFullName("");
    setCpf("");
    setBirthDate("");
    setBiologicalSex("");
    setPhone("");
    setError(null);
    setShowForm(true);
  }

  function openEdit(p: PatientItem) {
    setEditing(p);
    setFullName(p.fullName);
    setCpf(p.cpf ?? "");
    setBirthDate(formatDateISO(p.birthDate));
    setBiologicalSex(p.biologicalSex ?? "");
    setPhone(p.phone ?? "");
    setError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        fullName,
        cpf: cpf.trim() || null,
        birthDate,
        biologicalSex: biologicalSex || null,
        phone: phone.trim() || null,
      };
      const url = editing ? `/api/patients/${editing.id}` : "/api/patients";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao salvar paciente");
        return;
      }

      const saved: PatientItem = {
        id: data.patient.id,
        fullName: data.patient.fullName,
        cpf: data.patient.cpf,
        birthDate: data.patient.birthDate,
        biologicalSex: data.patient.biologicalSex,
        phone: data.patient.phone,
        reportCount: editing ? editing.reportCount : 0,
      };

      if (editing) {
        setPatients((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      } else {
        setPatients((prev) => [saved, ...prev]);
      }
      setShowForm(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Pacientes</h1>
          <p className="text-sm text-slate-500">Cadastro protegido (LGPD) — {patients.length} paciente(s)</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="rounded-md bg-sky-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-sky-800"
        >
          + Novo Paciente
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? "Editar Paciente" : "Cadastrar Paciente"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Fechar
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Nome completo *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">CPF (opcional)</label>
              <input
                type="text"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Data de nascimento *</label>
              <input
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Sexo biológico</label>
              <select
                value={biologicalSex}
                onChange={(e) => setBiologicalSex(e.target.value as "" | "M" | "F")}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              >
                <option value="">Não informado</option>
                <option value="F">Feminino</option>
                <option value="M">Masculino</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Telefone</label>
              <input
                type="text"
                placeholder="(11) 99999-9999"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      )}

      <div>
        <input
          type="search"
          placeholder="Buscar por nome ou CPF..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Paciente</th>
              <th className="px-4 py-3">CPF</th>
              <th className="px-4 py-3">Nascimento / Idade</th>
              <th className="px-4 py-3">Sexo</th>
              <th className="px-4 py-3">Laudos</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Nenhum paciente encontrado.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div>{p.fullName}</div>
                    {p.phone && <div className="text-xs text-slate-500">{p.phone}</div>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{formatCpf(p.cpf)}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {formatDateBR(p.birthDate)}{" "}
                    <span className="text-xs text-slate-500">({calcAgeYears(p.birthDate)} anos)</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {p.biologicalSex === "F" ? "Feminino" : p.biologicalSex === "M" ? "Masculino" : "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.reportCount}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Link
                      href={`/laudos/novo?patientId=${p.id}`}
                      className="rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100"
                    >
                      Novo laudo
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Editar
                    </button>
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
