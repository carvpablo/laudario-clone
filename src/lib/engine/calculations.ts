import {
  biradsSuggestion,
  dueDateFromLmp,
  ellipsoidVolume,
  formatDateBR,
  formatNumber,
  formatWeeksDays,
  gestationalAgeFromLmp,
  hadlockEfw,
  hadlockGestationalAge,
  isNum,
  round,
  tirads,
  type BiradsInput,
  type TiradsInput,
} from "./formulas";
import { resolvePath, type Scope } from "./expressions";
import type { Answers, CalcResult, Calculations, CalculationDef, FieldDef, TemplateSchema } from "./types";

type Args = Record<string, unknown>;
type CalcFn = (args: Args) => CalcResult | null;

function num(v: unknown): number | null {
  if (v && typeof v === "object" && "value" in v) v = (v as CalcResult).value;
  return isNum(v) ? v : null;
}
function str(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}
function allNums(...vals: unknown[]): number[] | null {
  const out = vals.map(num);
  return out.every((x) => x !== null) ? (out as number[]) : null;
}

/** Registro de funções de cálculo disponíveis para os templates. */
export const CALC_REGISTRY: Record<string, CalcFn> = {
  ellipsoidVolume: ({ a, b, c }) => {
    const n = allNums(a, b, c);
    if (!n || n.some((x) => x <= 0)) return null;
    const v = round(ellipsoidVolume(n[0], n[1], n[2]), 1);
    return { value: v, display: formatNumber(v, 1), unit: "cm³" };
  },

  sum: ({ values }) => {
    const list = (Array.isArray(values) ? values : [values]).map(num);
    if (list.some((x) => x === null)) return null;
    const v = round((list as number[]).reduce((a, b) => a + b, 0), 1);
    return { value: v, display: formatNumber(v, 1) };
  },

  max: ({ values }) => {
    const list = (Array.isArray(values) ? values : [values]).map(num).filter((x): x is number => x !== null);
    if (list.length === 0) return null;
    const v = Math.max(...list);
    return { value: v, display: formatNumber(v, 2) };
  },

  tirads: ({ composition, echogenicity, shape, margin, foci, maxDiameter }) => {
    if (![composition, echogenicity, shape, margin].every(str)) return null;
    const r = tirads({
      composition,
      echogenicity,
      shape,
      margin,
      foci: Array.isArray(foci) ? foci : [],
      maxDiameterCm: num(maxDiameter),
    } as TiradsInput);
    return {
      value: r.level,
      display: r.category,
      details: `${r.points} ponto${r.points === 1 ? "" : "s"} — ${r.description}. ${r.recommendation}`,
    };
  },

  birads: ({ shape, orientation, margin, echo }) => {
    if (![shape, orientation, margin, echo].every(str)) return null;
    const r = biradsSuggestion({ shape, orientation, margin, echo } as BiradsInput);
    return { value: r.category, display: r.category, details: r.description };
  },

  hadlockEfw: ({ bpd, hc, ac, fl }) => {
    const n = allNums(bpd, hc, ac, fl);
    if (!n || n.some((x) => x <= 0)) return null;
    const g = Math.round(hadlockEfw(n[0], n[1], n[2], n[3]));
    return { value: g, display: g.toLocaleString("pt-BR"), unit: "g" };
  },

  hadlockGa: ({ bpd, hc, ac, fl }) => {
    const n = allNums(bpd, hc, ac, fl);
    if (!n || n.some((x) => x <= 0)) return null;
    const w = hadlockGestationalAge(n[0], n[1], n[2], n[3]);
    return { value: round(w, 2), display: formatWeeksDays(w) };
  },

  gaFromLmp: ({ lmp, examDate }) => {
    const l = str(lmp);
    const e = str(examDate);
    if (!l || !e) return null;
    try {
      const w = gestationalAgeFromLmp(l, e);
      return { value: round(w, 2), display: formatWeeksDays(w) };
    } catch (err) {
      return { value: null, display: "—", warnings: [(err as Error).message] };
    }
  },

  dueDate: ({ lmp }) => {
    const l = str(lmp);
    if (!l) return null;
    try {
      const iso = dueDateFromLmp(l);
      return { value: iso, display: formatDateBR(iso) };
    } catch {
      return null;
    }
  },

  /** Diferença (semanas) entre duas IGs — útil para comparar biometria × DUM. */
  diffWeeks: ({ a, b }) => {
    const n = allNums(a, b);
    if (!n) return null;
    const d = round(n[0] - n[1], 1);
    return { value: d, display: formatNumber(Math.abs(d), 1) };
  },
};

function resolveArgs(def: CalculationDef, scope: Scope): Args {
  const out: Args = {};
  for (const [k, path] of Object.entries(def.args)) {
    out[k] = Array.isArray(path) ? path.map((p) => resolvePath(scope, p)) : resolvePath(scope, path);
  }
  return out;
}

function runCalc(def: CalculationDef, scope: Scope): CalcResult | null {
  const fn = CALC_REGISTRY[def.fn];
  if (!fn) throw new Error(`Função de cálculo desconhecida: ${def.fn}`);
  try {
    return fn(resolveArgs(def, scope));
  } catch (err) {
    return { value: null, display: "—", warnings: [(err as Error).message] };
  }
}

/** Contexto do exame, exposto aos templates como `$exam_date`, `$patient_sex` etc. */
export interface ReportContext {
  examDate?: string;
  patientSex?: "M" | "F" | null;
  patientAgeYears?: number | null;
}

export function withContext(answers: Answers, ctx: ReportContext = {}): Answers {
  return {
    ...answers,
    $exam_date: ctx.examDate ?? null,
    $patient_sex: ctx.patientSex ?? null,
    $patient_age: ctx.patientAgeYears ?? null,
  };
}

export function collectFields(schema: TemplateSchema): Map<string, FieldDef> {
  const map = new Map<string, FieldDef>();
  for (const s of schema.sections) for (const f of s.fields) map.set(f.id, f);
  return map;
}

/**
 * Executa todos os cálculos do template.
 * Ordem: cálculos por item de repeater → cálculos globais (na ordem declarada).
 */
export function computeCalculations(
  schema: TemplateSchema,
  answers: Answers,
  ctx: ReportContext = {},
): Calculations {
  const fields = collectFields(schema);
  const fullAnswers = withContext(answers, ctx);
  const calc: Calculations = {};
  const rootScope: Scope = { answers: fullAnswers, calc, fields };

  for (const [repeaterId, defs] of Object.entries(schema.itemCalculations ?? {})) {
    const repeater = fields.get(repeaterId);
    const items = Array.isArray(answers[repeaterId]) ? (answers[repeaterId] as Record<string, unknown>[]) : [];
    const itemFields = new Map<string, FieldDef>();
    if (repeater?.type === "repeater") for (const f of repeater.fields) itemFields.set(f.id, f);

    calc[repeaterId] = items.map((item, i) => {
      const itemCalc: Record<string, CalcResult> = {};
      const scope: Scope = { answers: item, calc: itemCalc, fields: itemFields, index: i + 1, root: rootScope };
      for (const def of defs) {
        const r = runCalc(def, scope);
        if (r) itemCalc[def.id] = r;
      }
      return itemCalc;
    });
  }

  for (const def of schema.calculations ?? []) {
    const r = runCalc(def, rootScope);
    if (r) calc[def.id] = r;
  }
  return calc;
}
