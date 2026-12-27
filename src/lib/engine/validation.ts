import { z } from "zod";
import { evaluateCondition, isEmptyValue, optionValue, type Scope } from "./expressions";
import { collectFields, withContext, type ReportContext } from "./calculations";
import type { Answers, FieldDef, LeafField, TemplateSchema } from "./types";

export interface FieldIssue {
  path: string; // ex.: "ld_comprimento" ou "ld_nodulos.0.composicao"
  message: string;
  level: "error" | "warning";
}

function leafZod(f: LeafField): z.ZodType {
  switch (f.type) {
    case "number":
      return z.number().finite();
    case "boolean":
      return z.boolean();
    case "multiselect":
      return z.array(z.string().max(200)).max(50);
    case "date":
      return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (use AAAA-MM-DD)");
    case "text":
    case "textarea":
      return z.string().max(f.maxLength ?? (f.type === "textarea" ? 5000 : 500));
    case "select":
      return z.string().max(200);
  }
}

/** Schema Zod (tolerante) gerado a partir do template: tipos corretos, campos opcionais. */
export function buildAnswersZod(schema: TemplateSchema) {
  const shape: Record<string, z.ZodType> = {};
  for (const section of schema.sections) {
    for (const f of section.fields) {
      if (f.type === "repeater") {
        const itemShape: Record<string, z.ZodType> = {};
        for (const sub of f.fields) itemShape[sub.id] = leafZod(sub).nullable().optional();
        shape[f.id] = z.array(z.object(itemShape)).max(f.maxItems ?? 30).nullable().optional();
      } else {
        shape[f.id] = leafZod(f).nullable().optional();
      }
    }
  }
  return z.object(shape);
}

/** Valida tipos e remove chaves desconhecidas. Lança ZodError se inválido. */
export function parseAnswers(schema: TemplateSchema, input: unknown): Answers {
  return buildAnswersZod(schema).parse(input ?? {}) as Answers;
}

function checkLeaf(f: LeafField, v: unknown, path: string, strict: boolean, issues: FieldIssue[]) {
  const label = f.label ?? f.id;
  if (isEmptyValue(v)) {
    if (strict && f.required) issues.push({ path, message: `${label}: campo obrigatório`, level: "error" });
    return;
  }
  if (f.type === "number" && typeof v === "number") {
    const unit = f.unit ? ` ${f.unit}` : "";
    if (f.min !== undefined && v < f.min)
      issues.push({ path, message: `${label}: valor mínimo ${f.min}${unit}`, level: "error" });
    if (f.max !== undefined && v > f.max)
      issues.push({ path, message: `${label}: valor máximo ${f.max}${unit}`, level: "error" });
    if (f.warnIfGreaterThan !== undefined && v > f.warnIfGreaterThan)
      issues.push({
        path,
        message: `${label}: ${v}${unit} parece alto — verifique a unidade (${f.unit ?? "?"})`,
        level: "warning",
      });
    if (f.warnIfLessThan !== undefined && v < f.warnIfLessThan)
      issues.push({
        path,
        message: `${label}: ${v}${unit} parece baixo — verifique a unidade (${f.unit ?? "?"})`,
        level: "warning",
      });
  }
  if (f.type === "select" && typeof v === "string") {
    if (!f.options.some((o) => optionValue(o) === v))
      issues.push({ path, message: `${label}: opção inválida`, level: "error" });
  }
  if (f.type === "multiselect" && Array.isArray(v)) {
    const allowed = new Set(f.options.map(optionValue));
    if (v.some((x) => !allowed.has(x)))
      issues.push({ path, message: `${label}: opção inválida`, level: "error" });
  }
}

/**
 * Verifica regras de negócio (obrigatoriedade, limites, unidades).
 * `strict = true` na finalização: campos obrigatórios visíveis passam a ser exigidos.
 */
export function validateAnswers(
  schema: TemplateSchema,
  answers: Answers,
  opts: { strict?: boolean; ctx?: ReportContext } = {},
): FieldIssue[] {
  const strict = opts.strict ?? false;
  const issues: FieldIssue[] = [];
  const fields = collectFields(schema);
  const scope: Scope = { answers: withContext(answers, opts.ctx), calc: {}, fields };

  for (const section of schema.sections) {
    if (!evaluateCondition(section.showIf, scope)) continue;
    for (const f of section.fields) {
      if (!evaluateCondition(f.showIf, scope)) continue;
      if (f.type === "repeater") {
        const items = Array.isArray(answers[f.id]) ? (answers[f.id] as Record<string, unknown>[]) : [];
        if (strict && f.required && items.length === 0)
          issues.push({ path: f.id, message: `${f.label ?? f.id}: adicione ao menos um item`, level: "error" });
        const itemFields = new Map<string, FieldDef>(f.fields.map((x) => [x.id, x]));
        items.forEach((item, i) => {
          const itemScope: Scope = { answers: item, calc: {}, fields: itemFields, root: scope, index: i + 1 };
          for (const sub of f.fields) {
            if (!evaluateCondition(sub.showIf, itemScope)) continue;
            const prefixed = { ...sub, label: `${f.itemLabel ?? "Item"} ${i + 1} — ${sub.label ?? sub.id}` } as LeafField;
            checkLeaf(prefixed, item[sub.id], `${f.id}.${i}.${sub.id}`, strict, issues);
          }
        });
      } else {
        checkLeaf(f, answers[f.id], f.id, strict, issues);
      }
    }
  }
  return issues;
}

/** Respostas iniciais com os valores `default` do template. */
export function buildDefaultAnswers(schema: TemplateSchema): Answers {
  const out: Answers = {};
  for (const section of schema.sections) {
    for (const f of section.fields) {
      if (f.type === "repeater") out[f.id] = [];
      else if (f.default !== undefined) out[f.id] = f.default as Answers[string];
    }
  }
  return out;
}

export function buildDefaultItem(field: Extract<FieldDef, { type: "repeater" }>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of field.fields) if (f.default !== undefined) out[f.id] = f.default;
  return out;
}
