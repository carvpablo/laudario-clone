"use client";

import { useState } from "react";
import { evaluateCondition, optionLabel, optionValue, type Scope } from "@/lib/engine/expressions";
import { parseLocaleNumber } from "@/lib/engine/formulas";
import { buildDefaultItem, type FieldIssue } from "@/lib/engine/validation";
import type { CalcResult, FieldDef, LeafField, RepeaterField } from "@/lib/engine/types";

interface LeafProps {
  field: LeafField;
  value: unknown;
  onChange: (val: unknown) => void;
  disabled?: boolean;
  issues: FieldIssue[];
}

const WIDTH_CLASS: Record<number, string> = {
  1: "sm:col-span-1",
  2: "sm:col-span-2",
  3: "sm:col-span-3",
  4: "sm:col-span-4",
};

function NumberInput({
  field,
  value,
  onChange,
  disabled,
}: {
  field: Extract<LeafField, { type: "number" }>;
  value: unknown;
  onChange: (v: unknown) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState<string>(() =>
    typeof value === "number" ? String(value).replace(".", ",") : "",
  );
  const [focused, setFocused] = useState(false);

  const displayed = focused
    ? text
    : typeof value === "number"
      ? String(value).replace(".", ",")
      : "";

  return (
    <div className="relative mt-1 flex items-center">
      <input
        type="text"
        inputMode="decimal"
        disabled={disabled}
        value={displayed}
        onFocus={() => {
          setFocused(true);
          setText(typeof value === "number" ? String(value).replace(".", ",") : "");
        }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          if (raw.trim() === "") {
            onChange(null);
            return;
          }
          const n = parseLocaleNumber(raw);
          if (n !== null) onChange(n);
        }}
        placeholder={field.unit ? `0,0` : ""}
        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 pr-11 text-sm text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-100"
      />
      {field.unit && (
        <span className="pointer-events-none absolute right-2.5 text-xs font-medium text-slate-400">
          {field.unit}
        </span>
      )}
    </div>
  );
}

export function LeafFieldInput({ field, value, onChange, disabled, issues }: LeafProps) {
  const colSpan = WIDTH_CLASS[field.width ?? (field.type === "textarea" ? 4 : 1)] ?? "sm:col-span-1";
  const errorIssue = issues.find((i) => i.level === "error");
  const warnIssue = issues.find((i) => i.level === "warning");

  return (
    <div className={colSpan}>
      <label className="block text-xs font-medium text-slate-700">
        {field.label ?? field.id}
        {field.required && <span className="ml-0.5 text-red-500">*</span>}
      </label>

      {field.type === "select" && (
        <select
          disabled={disabled}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-100"
        >
          <option value="">Selecione...</option>
          {field.options.map((opt) => {
            const val = optionValue(opt);
            return (
              <option key={val} value={val}>
                {optionLabel(opt)}
              </option>
            );
          })}
        </select>
      )}

      {field.type === "multiselect" && (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {field.options.map((opt) => {
            const val = optionValue(opt);
            const arr = Array.isArray(value) ? (value as string[]) : [];
            const checked = arr.includes(val);
            return (
              <button
                key={val}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (val === "none") {
                    onChange(checked ? [] : ["none"]);
                    return;
                  }
                  const withoutNone = arr.filter((x) => x !== "none");
                  const next = checked
                    ? withoutNone.filter((x) => x !== val)
                    : [...withoutNone, val];
                  onChange(next);
                }}
                className={`rounded-md border px-2 py-1 text-xs transition-colors ${
                  checked
                    ? "border-sky-600 bg-sky-50 font-medium text-sky-900"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                } disabled:opacity-60`}
              >
                {optionLabel(opt)}
              </button>
            );
          })}
        </div>
      )}

      {field.type === "number" && (
        <NumberInput field={field} value={value} onChange={onChange} disabled={disabled} />
      )}

      {field.type === "text" && (
        <input
          type="text"
          disabled={disabled}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-100"
        />
      )}

      {field.type === "textarea" && (
        <textarea
          rows={2}
          disabled={disabled}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-100"
        />
      )}

      {field.type === "date" && (
        <input
          type="date"
          disabled={disabled}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-100"
        />
      )}

      {field.type === "boolean" && (
        <label className="mt-1.5 inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            disabled={disabled}
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
          />
          <span>Sim</span>
        </label>
      )}

      {field.help && !errorIssue && !warnIssue && (
        <p className="mt-0.5 text-[11px] text-slate-400">{field.help}</p>
      )}
      {warnIssue && (
        <p className="mt-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          ⚠ {warnIssue.message}
        </p>
      )}
      {errorIssue && (
        <p className="mt-1 text-[11px] font-medium text-red-600">{errorIssue.message}</p>
      )}
    </div>
  );
}

interface RepeaterProps {
  field: RepeaterField;
  items: Record<string, unknown>[];
  itemCalcs: Record<string, CalcResult>[];
  rootScope: Scope;
  onChange: (items: Record<string, unknown>[]) => void;
  disabled?: boolean;
  allIssues: FieldIssue[];
}

export function RepeaterFieldInput({
  field,
  items,
  itemCalcs,
  rootScope,
  onChange,
  disabled,
  allIssues,
}: RepeaterProps) {
  const itemLabel = field.itemLabel ?? "Item";
  const maxItems = field.maxItems ?? 20;
  const itemFieldsMap = new Map<string, FieldDef>(field.fields.map((f) => [f.id, f]));

  function addItem() {
    if (items.length >= maxItems) return;
    onChange([...items, buildDefaultItem(field)]);
  }

  function removeItem(idx: number) {
    onChange(items.filter((_, i) => i !== idx));
  }

  function updateItem(idx: number, key: string, val: unknown) {
    onChange(items.map((item, i) => (i === idx ? { ...item, [key]: val } : item)));
  }

  return (
    <div className="sm:col-span-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-700">
          {field.label ?? field.id} ({items.length})
        </span>
        {!disabled && items.length < maxItems && (
          <button
            type="button"
            onClick={addItem}
            className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100"
          >
            + Adicionar {itemLabel}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/70 px-3 py-4 text-center text-xs text-slate-500">
          Nenhum {itemLabel.toLowerCase()} adicionado.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const calcs = itemCalcs[idx] ?? {};
            const itemScope: Scope = {
              answers: item,
              calc: calcs,
              fields: itemFieldsMap,
              index: idx + 1,
              root: rootScope,
            };
            const calcEntries = Object.entries(calcs);

            return (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {itemLabel} {idx + 1}
                    </span>
                    {calcEntries.map(([cid, res]) => (
                      <span
                        key={cid}
                        title={res.details}
                        className="inline-flex items-center rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-900"
                      >
                        {cid.toUpperCase()}: {res.display}
                        {res.unit ? ` ${res.unit}` : ""}
                      </span>
                    ))}
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Remover
                    </button>
                  )}
                </div>

                {calcEntries.some(([, r]) => r.details) && (
                  <div className="rounded bg-white px-2.5 py-1.5 text-[11px] text-slate-600 border border-slate-200">
                    {calcEntries
                      .filter(([, r]) => r.details)
                      .map(([cid, r]) => (
                        <div key={cid}>
                          <strong className="uppercase text-slate-800">{cid}:</strong> {r.details}
                        </div>
                      ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  {field.fields.map((sub) => {
                    if (!evaluateCondition(sub.showIf, itemScope)) return null;
                    const subPath = `${field.id}.${idx}.${sub.id}`;
                    const subIssues = allIssues.filter((i) => i.path === subPath);
                    return (
                      <LeafFieldInput
                        key={sub.id}
                        field={sub}
                        value={item[sub.id]}
                        onChange={(v) => updateItem(idx, sub.id, v)}
                        disabled={disabled}
                        issues={subIssues}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
