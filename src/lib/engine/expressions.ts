import type { Answers, CalcResult, Calculations, Condition, FieldDef, LeafField, OptionDef } from "./types";

/** Escopo de avaliação: respostas + cálculos (+ dados do item em repeaters). */
export interface Scope {
  answers: Answers | Record<string, unknown>;
  calc: Calculations | Record<string, CalcResult>;
  /** Mapa id → definição do campo, para formatar selects. */
  fields: Map<string, FieldDef>;
  index?: number;
  /** Escopo global (acessível com o prefixo `$root.` dentro de repeaters). */
  root?: Scope;
}

export function optionValue(o: OptionDef): string {
  return typeof o === "string" ? o : o.value;
}
export function optionLabel(o: OptionDef): string {
  return typeof o === "string" ? o : o.label;
}
export function optionText(o: OptionDef): string {
  return typeof o === "string" ? o : (o.text ?? o.label);
}

export function indexFields(fields: FieldDef[], map = new Map<string, FieldDef>()) {
  for (const f of fields) map.set(f.id, f);
  return map;
}

/** Resolve um caminho (`campo`, `calc.x`, `calc.x.value`, `index`, `$root.campo`). */
export function resolvePath(scope: Scope, path: string): unknown {
  if (path.startsWith("$root.")) {
    return scope.root ? resolvePath(scope.root, path.slice(6)) : undefined;
  }
  if (path === "index") return scope.index;
  if (path.startsWith("calc.")) {
    const [, id, prop] = path.split(".");
    const r = (scope.calc as Record<string, unknown>)[id];
    if (r == null) return undefined;
    if (prop) return (r as Record<string, unknown>)[prop];
    return r;
  }
  return (scope.answers as Record<string, unknown>)[path];
}

function rawValue(v: unknown): unknown {
  // Para condições em cálculos, compara-se o `value`.
  if (v && typeof v === "object" && !Array.isArray(v) && "value" in v) {
    return (v as CalcResult).value;
  }
  return v;
}

export function isEmptyValue(v: unknown): boolean {
  return (
    v === undefined ||
    v === null ||
    v === "" ||
    (Array.isArray(v) && v.length === 0)
  );
}

export function evaluateCondition(cond: Condition | undefined, scope: Scope): boolean {
  if (!cond) return true;
  if ("all" in cond) return cond.all.every((c) => evaluateCondition(c, scope));
  if ("any" in cond) return cond.any.some((c) => evaluateCondition(c, scope));
  if ("not" in cond) return !evaluateCondition(cond.not, scope);

  const v = rawValue(resolvePath(scope, cond.field));
  const target = cond.value;
  switch (cond.op) {
    case "eq":
      return v === target;
    case "neq":
      return v !== target;
    case "in":
      return Array.isArray(target) && target.includes(v);
    case "nin":
      return Array.isArray(target) && !target.includes(v);
    case "gt":
      return typeof v === "number" && v > (target as number);
    case "gte":
      return typeof v === "number" && v >= (target as number);
    case "lt":
      return typeof v === "number" && v < (target as number);
    case "lte":
      return typeof v === "number" && v <= (target as number);
    case "filled":
      return !isEmptyValue(v);
    case "empty":
      return isEmptyValue(v);
    case "includes":
      return Array.isArray(v) && v.includes(target);
    case "count_gt":
      return Array.isArray(v) && v.length > (target as number);
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Formatação de valores para o texto do laudo
// ---------------------------------------------------------------------------

export const MISSING = "___";

function formatOption(field: LeafField | undefined, v: string): string {
  if (!field || !("options" in field)) return v;
  const opt = field.options.find((o) => optionValue(o) === v);
  return opt ? optionText(opt) : v;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

export function formatValue(scope: Scope, path: string): string {
  const v = resolvePath(scope, path);
  if (isEmptyValue(v)) return MISSING;

  if (path.startsWith("calc.")) {
    if (typeof v === "object" && v !== null && "display" in v) return (v as CalcResult).display;
    if (typeof v === "number") return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    return String(v);
  }

  const fieldId = path.startsWith("$root.") ? path.slice(6) : path;
  const field = (path.startsWith("$root.") ? scope.root?.fields : scope.fields)?.get(fieldId) as
    | LeafField
    | undefined;

  if (typeof v === "number") {
    const decimals = field && field.type === "number" ? (field.decimals ?? 2) : 2;
    return v.toLocaleString("pt-BR", { maximumFractionDigits: decimals });
  }
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (Array.isArray(v)) return joinList(v.map((x) => formatOption(field, String(x))));
  if (typeof v === "string" && field?.type === "date" && /^\d{4}-\d{2}-\d{2}/.test(v)) {
    const [y, m, d] = v.slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  }
  return formatOption(field, String(v));
}

const FILTERS: Record<string, (s: string) => string> = {
  lower: (s) => s.toLocaleLowerCase("pt-BR"),
  upper: (s) => s.toLocaleUpperCase("pt-BR"),
  cap: (s) => s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1),
};

function interpolatePlaceholders(template: string, scope: Scope): string {
  return template.replace(/\{\{\s*([^}|]+?)\s*(?:\|\s*([a-z]+)\s*)?\}\}/g, (_m, path, filter) => {
    let s = formatValue(scope, path);
    if (filter && s !== MISSING && FILTERS[filter]) s = FILTERS[filter](s);
    return s;
  });
}

/**
 * Interpola `{{caminho|filtro}}` em um template de texto.
 * Trechos entre `[[ ... ]]` são opcionais: removidos se algum valor interno estiver vazio.
 */
export function interpolate(template: string, scope: Scope): string {
  const withOptional = template.replace(/\[\[([\s\S]*?)\]\]/g, (_m, inner: string) => {
    const s = interpolatePlaceholders(inner, scope);
    return s.includes(MISSING) ? "" : s;
  });
  return interpolatePlaceholders(withOptional, scope);
}

/** Coloca a primeira letra de uma frase em maiúscula. */
export function capitalizeSentence(s: string): string {
  const t = s.trim();
  return t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
}
