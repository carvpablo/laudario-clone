"use client";

import Link from "next/link";
import { useState } from "react";
import { STATUS_LABELS } from "@/lib/utils";

interface VerifiedReport {
  verificationCode: string;
  status: string;
  examTitle: string;
  modality: string;
  examDate: string;
  finalizedAt: string;
  contentHash: string;
  patientMasked: string;
  doctor: { name: string; crm: string | null; crmUf: string | null; rqe: string | null };
  conclusionText: string | null;
}

export function VerifyClient({
  initialCode = "",
  isAuthenticated = false,
}: {
  initialCode?: string;
  isAuthenticated?: boolean;
}) {
  const [code, setCode] = useState(initialCode);
  const [factor, setFactor] = useState<"birthDate" | "cpfLast4">("birthDate");
  const [birthDate, setBirthDate] = useState("");
  const [cpfLast4, setCpfLast4] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifiedReport | null>(null);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const payload =
        factor === "birthDate"
          ? { code: code.trim(), birthDate }
          : { code: code.trim(), cpfLast4: cpfLast4.replace(/\D/g, "") };
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível validar o laudo");
        return;
      }
      setResult(data.report);
    } catch {
      setError("Erro de conexão ao verificar autenticidade");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={isAuthenticated ? "py-4" : "min-h-screen bg-slate-100 px-4 py-10"}>
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex justify-start">
          <Link
            href={isAuthenticated ? "/" : "/login"}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
          >
            ← {isAuthenticated ? "Voltar para a página inicial" : "Ir para o login"}
          </Link>
        </div>

        <div className="text-center space-y-1">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-sky-700 text-sm font-bold text-white">
            LM
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Validação de Autenticidade de Laudo</h1>
          <p className="text-xs text-slate-500">
            Por segurança (LGPD), além do código do QR Code é necessário confirmar um segundo dado do paciente.
          </p>
        </div>

        <form onSubmit={handleVerify} className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Código de verificação *</label>
            <input
              type="text"
              required
              placeholder="XXXX-XXXX-XXXX"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase tracking-wider focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700">Segundo fator de verificação *</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFactor("birthDate")}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                  factor === "birthDate"
                    ? "border-sky-600 bg-sky-50 text-sky-900"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                Data de nascimento
              </button>
              <button
                type="button"
                onClick={() => setFactor("cpfLast4")}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                  factor === "cpfLast4"
                    ? "border-sky-600 bg-sky-50 text-sky-900"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                4 últimos dígitos do CPF
              </button>
            </div>

            {factor === "birthDate" ? (
              <input
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            ) : (
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={4}
                pattern="\d{4}"
                placeholder="Ex.: 8909"
                value={cpfLast4}
                onChange={(e) => setCpfLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest focus:border-sky-600 focus:outline-none"
              />
            )}
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
          >
            {loading ? "Verificando..." : "Validar Laudo"}
          </button>
        </form>

        {result && (
          <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                ✓ Laudo autêntico
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                {STATUS_LABELS[result.status] ?? result.status}
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Exame</dt>
                <dd className="font-medium text-slate-900">{result.examTitle}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Paciente (parcial)</dt>
                <dd className="font-medium text-slate-900">{result.patientMasked}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Data do exame</dt>
                <dd className="font-medium text-slate-900">{result.examDate}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Finalizado em</dt>
                <dd className="font-medium text-slate-900">{result.finalizedAt}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Médico responsável</dt>
                <dd className="font-medium text-slate-900">
                  {result.doctor.name}
                  {result.doctor.crm
                    ? ` — CRM ${result.doctor.crm}${result.doctor.crmUf ? `/${result.doctor.crmUf}` : ""}`
                    : ""}
                  {result.doctor.rqe ? ` · RQE ${result.doctor.rqe}` : ""}
                </dd>
              </div>
              {result.conclusionText && (
                <div className="sm:col-span-2 rounded bg-slate-50 p-2.5">
                  <dt className="text-slate-500 mb-1">Impressão diagnóstica</dt>
                  <dd className="whitespace-pre-line font-medium text-slate-900">{result.conclusionText}</dd>
                </div>
              )}
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Hash SHA-256</dt>
                <dd className="font-mono text-[10px] text-slate-700 break-all">{result.contentHash}</dd>
              </div>
            </dl>
          </div>
        )}

        {!isAuthenticated && (
          <div className="text-center">
            <Link href="/login" className="text-xs text-slate-500 hover:text-slate-800 underline">
              Acesso restrito da clínica
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
