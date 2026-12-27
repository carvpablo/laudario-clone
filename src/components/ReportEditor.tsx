"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { collectFields, withContext } from "@/lib/engine/calculations";
import { evaluateCondition, type Scope } from "@/lib/engine/expressions";
import { renderReport } from "@/lib/engine/render";
import { validateAnswers, type FieldIssue } from "@/lib/engine/validation";
import type { Answers, CalcResult, TemplateSchema, TextRules } from "@/lib/engine/types";
import type { Role } from "@/generated/prisma/enums";
import { calcAgeYears, formatDateBR, formatDateTimeBR, STATUS_LABELS } from "@/lib/utils";
import { LeafFieldInput, RepeaterFieldInput } from "./DynamicField";

export interface EditorReportData {
  id: string;
  status: "DRAFT" | "FINALIZED" | "AMENDED";
  examDate: string; // yyyy-mm-dd
  answers: Answers;
  renderedHtml: string | null;
  conclusionText: string | null;
  verificationCode: string | null;
  contentHash: string | null;
  finalizedAt: string | null;
  template: {
    id: string;
    slug: string;
    title: string;
    modality: string;
    version: number;
    schema: TemplateSchema;
    textRules: TextRules;
  };
  patient: {
    id: string;
    fullName: string;
    birthDate: string;
    biologicalSex: "M" | "F" | null;
  };
  doctor: {
    id: string;
    name: string;
    crm: string | null;
    crmUf: string | null;
    rqe: string | null;
  };
  amendments: {
    id: string;
    reason: string;
    createdAt: string;
    authorName: string;
  }[];
}

export function ReportEditor({
  report: initialReport,
  userRole,
  currentUserId,
}: {
  report: EditorReportData;
  userRole: Role;
  currentUserId: string;
}) {
  const router = useRouter();
  const [report, setReport] = useState(initialReport);
  const [answers, setAnswers] = useState<Answers>(initialReport.answers);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [showAmendModal, setShowAmendModal] = useState(false);
  const [amendReason, setAmendReason] = useState("");
  const [amendText, setAmendText] = useState("");
  const [amending, setAmending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [showStrictErrors, setShowStrictErrors] = useState(false);

  const isDraft = report.status === "DRAFT";
  const isResponsibleDoctor = userRole === "DOCTOR" && report.doctor.id === currentUserId;
  const canFinalize = isDraft && isResponsibleDoctor;
  const canAmend = !isDraft && userRole === "DOCTOR";

  const reportCtx = useMemo(
    () => ({
      examDate: report.examDate,
      patientSex: report.patient.biologicalSex,
      patientAgeYears: calcAgeYears(report.patient.birthDate, report.examDate),
    }),
    [report.examDate, report.patient.biologicalSex, report.patient.birthDate],
  );

  // Motor determinístico compartilhado: recalcula escores e prévia em tempo real
  const rendered = useMemo(
    () =>
      renderReport(
        {
          title: report.template.title,
          schema: report.template.schema,
          textRules: report.template.textRules,
        },
        answers,
        reportCtx,
      ),
    [report.template, answers, reportCtx],
  );

  const issues: FieldIssue[] = useMemo(
    () => validateAnswers(report.template.schema, answers, { strict: showStrictErrors, ctx: reportCtx }),
    [report.template.schema, answers, showStrictErrors, reportCtx],
  );

  const rootScope: Scope = useMemo(
    () => ({
      answers: withContext(answers, reportCtx),
      calc: rendered.calculations,
      fields: collectFields(report.template.schema),
    }),
    [answers, reportCtx, rendered.calculations, report.template.schema],
  );

  const updateField = useCallback((id: string, val: unknown) => {
    setAnswers((prev) => ({ ...prev, [id]: val as Answers[string] }));
    setDirty(true);
  }, []);

  const handleSaveDraft = useCallback(async () => {
    if (!isDraft) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Erro ao salvar rascunho" });
        return;
      }
      setDirty(false);
      setFeedback({ type: "ok", text: "Rascunho salvo." });
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao salvar." });
    } finally {
      setSaving(false);
    }
  }, [answers, isDraft, report.id]);

  // Atalho Ctrl+S para salvar rascunho
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (isDraft && !saving) void handleSaveDraft();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveDraft, isDraft, saving]);

  function openFinalizeConfirm() {
    setShowStrictErrors(true);
    const strictIssues = validateAnswers(report.template.schema, answers, { strict: true, ctx: reportCtx });
    const errors = strictIssues.filter((i) => i.level === "error");
    if (errors.length > 0) {
      setFeedback({
        type: "error",
        text: `Existem ${errors.length} campo(s) obrigatório(s) ou inválido(s) para corrigir antes de finalizar.`,
      });
      return;
    }
    setFeedback(null);
    setShowFinalizeModal(true);
  }

  async function confirmFinalize() {
    setFinalizing(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/reports/${report.id}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShowFinalizeModal(false);
        setShowStrictErrors(true);
        setFeedback({ type: "error", text: data.error || "Não foi possível finalizar o laudo" });
        return;
      }
      setReport((prev) => ({
        ...prev,
        status: data.report.status,
        renderedHtml: data.report.renderedHtml,
        conclusionText: data.report.conclusionText,
        verificationCode: data.report.verificationCode,
        contentHash: data.report.contentHash,
        finalizedAt: data.report.finalizedAt,
      }));
      setDirty(false);
      setShowFinalizeModal(false);
      setFeedback({ type: "ok", text: "Laudo finalizado com snapshot imutável, hash SHA-256 e PDF gerados." });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao finalizar." });
    } finally {
      setFinalizing(false);
    }
  }

  async function handleAmend(e: React.FormEvent) {
    e.preventDefault();
    setAmending(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/reports/${report.id}/amend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: amendReason, addendumText: amendText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Erro ao registrar retificação" });
        return;
      }
      setReport((prev) => ({
        ...prev,
        status: "AMENDED",
        renderedHtml: data.report.renderedHtml,
        contentHash: data.report.contentHash,
        amendments: [
          {
            id: data.amendment.id,
            reason: data.amendment.reason,
            createdAt: data.amendment.createdAt,
            authorName: "Você",
          },
          ...prev.amendments,
        ],
      }));
      setShowAmendModal(false);
      setAmendReason("");
      setAmendText("");
      setFeedback({ type: "ok", text: "Retificação registrada e novo PDF gerado preservando o original." });
      router.refresh();
    } finally {
      setAmending(false);
    }
  }

  // Cálculos globais para exibir no painel de resumo
  const globalCalcs = (report.template.schema.calculations ?? [])
    .map((def) => ({
      id: def.id,
      label: def.label ?? def.id,
      res: rendered.calculations[def.id] as CalcResult | undefined,
    }))
    .filter((c) => c.res && c.res.display);

  const previewHtml = isDraft ? rendered.html : (report.renderedHtml ?? rendered.html);

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Barra superior do editor */}
      <div className="border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <Link href="/" className="text-xs font-medium text-slate-500 hover:text-slate-800">
            ← Voltar
          </Link>
          <span className="text-slate-300">|</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-slate-900">
                {report.patient.fullName}
              </h1>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  report.status === "DRAFT"
                    ? "bg-amber-100 text-amber-800"
                    : report.status === "FINALIZED"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-indigo-100 text-indigo-800"
                }`}
              >
                {STATUS_LABELS[report.status]}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {report.template.title} · Exame em {formatDateBR(report.examDate)} · {report.doctor.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDraft && (
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {saving ? "Salvando..." : dirty ? "Salvar rascunho*" : "Salvo"}
            </button>
          )}

          {canFinalize && (
            <button
              type="button"
              onClick={openFinalizeConfirm}
              disabled={finalizing}
              className="rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Finalizar Laudo
            </button>
          )}

          {!isDraft && (
            <>
              <a
                href={`/api/reports/${report.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md bg-sky-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-800"
              >
                Baixar PDF
              </a>
              {canAmend && (
                <button
                  type="button"
                  onClick={() => setShowAmendModal(true)}
                  className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-100"
                >
                  Retificar / Adendo
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`px-6 py-2 text-xs font-medium border-b ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Split-screen principal */}
      <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-2">
        {/* Esquerda: Formulário estruturado */}
        <div className="overflow-y-auto border-r border-slate-200 bg-slate-50 p-4 sm:p-6 space-y-5">
          {isDraft && !canFinalize && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
              Rascunho em preparação — somente o médico responsável (<strong>{report.doctor.name}</strong>) pode finalizar e assinar este laudo.
            </div>
          )}

          {!isDraft && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900 space-y-1">
              <div className="font-semibold">Laudo finalizado (snapshot imutável)</div>
              <div>
                Finalizado em {formatDateTimeBR(report.finalizedAt)} · Código:{" "}
                <Link
                  href={`/validar/${report.verificationCode}`}
                  className="font-mono font-bold underline"
                >
                  {report.verificationCode}
                </Link>
              </div>
              {report.contentHash && (
                <div className="font-mono text-[10px] text-emerald-800 break-all">
                  SHA-256: {report.contentHash}
                </div>
              )}
            </div>
          )}

          {globalCalcs.length > 0 && (
            <div className="rounded-lg border border-sky-200 bg-white p-3.5 shadow-2xs">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-sky-800">
                Cálculos automáticos
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {globalCalcs.map((c) => (
                  <div key={c.id} className="rounded bg-sky-50/70 px-2.5 py-1.5">
                    <div className="text-[11px] text-slate-500">{c.label}</div>
                    <div className="text-sm font-semibold text-slate-900">
                      {c.res!.display}
                      {c.res!.unit ? ` ${c.res!.unit}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.template.schema.sections.map((section) => {
            if (!evaluateCondition(section.showIf, rootScope)) return null;
            return (
              <section
                key={section.id}
                className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <h2 className="border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                  {section.title}
                </h2>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
                  {section.fields.map((field) => {
                    if (!evaluateCondition(field.showIf, rootScope)) return null;
                    if (field.type === "repeater") {
                      const items = Array.isArray(answers[field.id])
                        ? (answers[field.id] as Record<string, unknown>[])
                        : [];
                      const itemCalcs =
                        (rendered.calculations[field.id] as Record<string, CalcResult>[] | undefined) ??
                        [];
                      return (
                        <RepeaterFieldInput
                          key={field.id}
                          field={field}
                          items={items}
                          itemCalcs={itemCalcs}
                          rootScope={rootScope}
                          onChange={(next) => updateField(field.id, next)}
                          disabled={!isDraft}
                          allIssues={issues}
                        />
                      );
                    }
                    const fieldIssues = issues.filter((i) => i.path === field.id);
                    return (
                      <LeafFieldInput
                        key={field.id}
                        field={field}
                        value={answers[field.id]}
                        onChange={(v) => updateField(field.id, v)}
                        disabled={!isDraft}
                        issues={fieldIssues}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}

          {report.amendments.length > 0 && (
            <section className="rounded-lg border border-indigo-200 bg-white p-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
                Histórico de retificações ({report.amendments.length})
              </h2>
              <ul className="space-y-2 text-xs text-slate-700">
                {report.amendments.map((a) => (
                  <li key={a.id} className="rounded bg-indigo-50/50 p-2.5">
                    <div className="font-medium text-slate-900">{a.reason}</div>
                    <div className="text-[11px] text-slate-500">
                      {a.authorName} · {formatDateTimeBR(a.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Direita: Prévia do laudo em tempo real */}
        <div className="overflow-y-auto bg-slate-200/70 p-4 sm:p-6">
          <div className="mx-auto max-w-[740px] rounded-md border border-slate-300 bg-white p-8 shadow-sm">
            <div className="mb-4 flex items-center justify-between border-b-2 border-sky-900 pb-2">
              <div>
                <div className="text-sm font-bold text-sky-950">Prévia do Laudo</div>
                <div className="text-[11px] text-slate-500">
                  {isDraft
                    ? rendered.missingCount > 0
                      ? `${rendered.missingCount} campo(s) pendente(s) destacado(s)`
                      : "Pronto para revisão e finalização"
                    : "Documento finalizado (snapshot)"}
                </div>
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                {report.template.modality} · v{report.template.version}
              </span>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-x-4 gap-y-1 rounded bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-3">
              <div className="col-span-2 sm:col-span-2">
                <strong>Paciente:</strong> {report.patient.fullName}
              </div>
              <div>
                <strong>Idade:</strong> {reportCtx.patientAgeYears} anos
              </div>
              <div>
                <strong>Data do exame:</strong> {formatDateBR(report.examDate)}
              </div>
              <div>
                <strong>Nascimento:</strong> {formatDateBR(report.patient.birthDate)}
              </div>
              <div>
                <strong>Sexo:</strong>{" "}
                {report.patient.biologicalSex === "F"
                  ? "Feminino"
                  : report.patient.biologicalSex === "M"
                    ? "Masculino"
                    : "—"}
              </div>
            </div>

            {/* HTML seguro gerado pelo motor (todos os textos são escapados em render.ts) */}
            <div
              className="report-preview"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />

            <div className="mt-10 border-t border-slate-200 pt-4 text-center text-xs text-slate-700">
              <div className="font-semibold text-slate-900">{report.doctor.name}</div>
              <div>
                {report.doctor.crm
                  ? `CRM ${report.doctor.crm}${report.doctor.crmUf ? `/${report.doctor.crmUf}` : ""}`
                  : ""}
                {report.doctor.rqe ? ` — RQE ${report.doctor.rqe}` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de confirmação de finalização */}
      {showFinalizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Confirmar finalização do laudo</h3>
            <p className="text-sm text-slate-600">
              Ao finalizar, o laudo receberá um <strong>snapshot imutável</strong>, hash{" "}
              <strong>SHA-256</strong>, <strong>QR Code de validação</strong> e terá o PDF gerado em
              armazenamento privado. Correções futuras só poderão ser feitas por meio de{" "}
              <strong>retificação/adendo</strong>.
            </p>
            {rendered.missingCount > 0 && (
              <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                Atenção: ainda há {rendered.missingCount} lacuna(s) (&ldquo;___&rdquo;) na prévia do laudo.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={finalizing}
                onClick={() => setShowFinalizeModal(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Revisar
              </button>
              <button
                type="button"
                disabled={finalizing}
                onClick={confirmFinalize}
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {finalizing ? "Finalizando e gerando PDF..." : "Confirmar e Finalizar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de retificação/adendo */}
      {showAmendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleAmend} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Registrar Retificação / Adendo</h3>
            <p className="text-xs text-slate-500">
              O texto original do laudo será preservado integralmente no histórico de retificações.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700">Motivo da retificação *</label>
              <input
                type="text"
                required
                minLength={5}
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                placeholder="Ex.: Correção de medida do nódulo / complemento clínico"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Texto do adendo *</label>
              <textarea
                rows={4}
                required
                minLength={5}
                value={amendText}
                onChange={(e) => setAmendText(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={amending}
                onClick={() => setShowAmendModal(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={amending}
                className="rounded-md bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                {amending ? "Registrando..." : "Registrar Retificação"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
