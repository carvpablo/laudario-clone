/**
 * Funções de cálculo determinísticas (puras e testáveis).
 * Todas as medidas lineares de entrada estão em centímetros, salvo indicação.
 */

// ---------------------------------------------------------------------------
// Utilidades numéricas
// ---------------------------------------------------------------------------

export function round(value: number, decimals = 1): number {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

export function formatNumber(value: number, decimals = 1): string {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Converte entrada do usuário ("1,5", "1.5", 1.5) em número ou null. */
export function parseLocaleNumber(input: unknown): number | null {
  if (isNum(input)) return input;
  if (typeof input !== "string") return null;
  const s = input.trim().replace(/\s/g, "").replace(",", ".");
  if (s === "" || s === "-" || s === ".") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// Volume (fórmula do elipsoide)
// ---------------------------------------------------------------------------

export const ELLIPSOID_COEFFICIENT = 0.523;

/** Volume elipsoide em cm³ (= mL) a partir de três diâmetros em cm. */
export function ellipsoidVolume(a: number, b: number, c: number): number {
  if (![a, b, c].every((x) => isNum(x) && x > 0)) {
    throw new RangeError("Diâmetros devem ser números positivos");
  }
  return ELLIPSOID_COEFFICIENT * a * b * c;
}

// ---------------------------------------------------------------------------
// ACR TI-RADS (2017)
// ---------------------------------------------------------------------------

export type TiradsComposition =
  | "cystic"
  | "spongiform"
  | "mixed"
  | "solid";
export type TiradsEchogenicity =
  | "anechoic"
  | "hyperechoic"
  | "isoechoic"
  | "hypoechoic"
  | "very_hypoechoic";
export type TiradsShape = "wider" | "taller";
export type TiradsMargin =
  | "smooth"
  | "ill_defined"
  | "lobulated_irregular"
  | "extrathyroidal";
export type TiradsFocus =
  | "none"
  | "comet_tail"
  | "macrocalcifications"
  | "peripheral"
  | "punctate";

export interface TiradsInput {
  composition: TiradsComposition;
  echogenicity: TiradsEchogenicity;
  shape: TiradsShape;
  margin: TiradsMargin;
  foci?: TiradsFocus[];
  /** Maior diâmetro em cm (para recomendação de PAAF/seguimento). */
  maxDiameterCm?: number | null;
}

export interface TiradsResult {
  points: number;
  level: 1 | 2 | 3 | 4 | 5;
  category: string; // "TR1".."TR5"
  description: string;
  recommendation: string;
}

const COMPOSITION_POINTS: Record<TiradsComposition, number> = {
  cystic: 0,
  spongiform: 0,
  mixed: 1,
  solid: 2,
};
const ECHO_POINTS: Record<TiradsEchogenicity, number> = {
  anechoic: 0,
  hyperechoic: 1,
  isoechoic: 1,
  hypoechoic: 2,
  very_hypoechoic: 3,
};
const SHAPE_POINTS: Record<TiradsShape, number> = { wider: 0, taller: 3 };
const MARGIN_POINTS: Record<TiradsMargin, number> = {
  smooth: 0,
  ill_defined: 0,
  lobulated_irregular: 2,
  extrathyroidal: 3,
};
const FOCI_POINTS: Record<TiradsFocus, number> = {
  none: 0,
  comet_tail: 0,
  macrocalcifications: 1,
  peripheral: 2,
  punctate: 3,
};

const TIRADS_DESCRIPTIONS = [
  "",
  "Benigno",
  "Não suspeito",
  "Levemente suspeito",
  "Moderadamente suspeito",
  "Altamente suspeito",
];

/** Limiares de PAAF / seguimento por categoria (cm). */
const TIRADS_THRESHOLDS: Record<number, { fna: number; follow: number } | null> = {
  1: null,
  2: null,
  3: { fna: 2.5, follow: 1.5 },
  4: { fna: 1.5, follow: 1.0 },
  5: { fna: 1.0, follow: 0.5 },
};

export function tirads(input: TiradsInput): TiradsResult {
  let points: number;
  if (input.composition === "spongiform") {
    // ACR: nódulo espongiforme → não somar pontos das demais categorias.
    points = 0;
  } else {
    const foci = (input.foci ?? []).filter((f) => f in FOCI_POINTS);
    const fociUnique = Array.from(new Set(foci));
    points =
      COMPOSITION_POINTS[input.composition] +
      ECHO_POINTS[input.echogenicity] +
      SHAPE_POINTS[input.shape] +
      MARGIN_POINTS[input.margin] +
      fociUnique.reduce((acc, f) => acc + FOCI_POINTS[f], 0);
  }

  const level: TiradsResult["level"] =
    points === 0 ? 1 : points <= 2 ? 2 : points === 3 ? 3 : points <= 6 ? 4 : 5;

  return {
    points,
    level,
    category: `TR${level}`,
    description: TIRADS_DESCRIPTIONS[level],
    recommendation: tiradsRecommendation(level, input.maxDiameterCm ?? null),
  };
}

export function tiradsRecommendation(level: number, maxDiameterCm: number | null): string {
  const t = TIRADS_THRESHOLDS[level];
  if (!t) return "Sem indicação de PAAF.";
  if (!isNum(maxDiameterCm)) return "Informar o maior diâmetro para recomendação.";
  if (maxDiameterCm >= t.fna) return `PAAF indicada (≥ ${formatNumber(t.fna)} cm).`;
  if (maxDiameterCm >= t.follow) return `Seguimento ultrassonográfico (≥ ${formatNumber(t.follow)} cm).`;
  return "Sem indicação de PAAF ou seguimento pelo tamanho.";
}

// ---------------------------------------------------------------------------
// BI-RADS ultrassonográfico (sugestão heurística — decisão final do médico)
// ---------------------------------------------------------------------------

export type BiradsShape = "oval" | "round" | "irregular";
export type BiradsOrientation = "parallel" | "not_parallel";
export type BiradsMargin =
  | "circumscribed"
  | "indistinct"
  | "angular"
  | "microlobulated"
  | "spiculated";
export type BiradsEcho =
  | "anechoic"
  | "hyperechoic"
  | "complex"
  | "hypoechoic"
  | "isoechoic"
  | "heterogeneous";

export interface BiradsInput {
  shape: BiradsShape;
  orientation: BiradsOrientation;
  margin: BiradsMargin;
  echo: BiradsEcho;
}

export interface BiradsResult {
  category: "2" | "3" | "4A" | "4B" | "4C" | "5";
  suspiciousFeatures: number;
  description: string;
}

const BIRADS_DESCRIPTIONS: Record<BiradsResult["category"], string> = {
  "2": "Achado benigno",
  "3": "Achado provavelmente benigno",
  "4A": "Baixa suspeita de malignidade",
  "4B": "Moderada suspeita de malignidade",
  "4C": "Alta suspeita de malignidade",
  "5": "Altamente sugestivo de malignidade",
};

export function biradsSuggestion(input: BiradsInput): BiradsResult {
  const suspicious = [
    input.shape === "irregular",
    input.orientation === "not_parallel",
    input.margin !== "circumscribed",
    input.margin === "spiculated" || input.margin === "angular",
    input.echo === "complex",
  ].filter(Boolean).length;

  let category: BiradsResult["category"];
  const simpleCyst =
    input.echo === "anechoic" &&
    input.margin === "circumscribed" &&
    input.shape !== "irregular" &&
    input.orientation === "parallel";

  if (simpleCyst) category = "2";
  else if (suspicious === 0) category = "3";
  else if (suspicious === 1) category = "4A";
  else if (suspicious === 2) category = "4B";
  else if (suspicious === 3) category = "4C";
  else category = "5";

  return { category, suspiciousFeatures: suspicious, description: BIRADS_DESCRIPTIONS[category] };
}

// ---------------------------------------------------------------------------
// Obstetrícia — Hadlock
// ---------------------------------------------------------------------------

/**
 * Peso fetal estimado (Hadlock IV, 1985) — DBP, CC, CA, CF em cm. Retorna gramas.
 * log10(PFE) = 1.3596 − 0.00386·CA·CF + 0.0064·CC + 0.00061·DBP·CA + 0.0424·CA + 0.174·CF
 */
export function hadlockEfw(bpd: number, hc: number, ac: number, fl: number): number {
  if (![bpd, hc, ac, fl].every((x) => isNum(x) && x > 0)) {
    throw new RangeError("Biometria inválida");
  }
  const log10 =
    1.3596 -
    0.00386 * ac * fl +
    0.0064 * hc +
    0.00061 * bpd * ac +
    0.0424 * ac +
    0.174 * fl;
  return 10 ** log10;
}

/**
 * Idade gestacional (Hadlock 1984, 4 parâmetros), em semanas decimais.
 * IG = 10.85 + 0.060·CC·CF + 0.6700·DBP + 0.1680·CA
 */
export function hadlockGestationalAge(bpd: number, hc: number, ac: number, fl: number): number {
  if (![bpd, hc, ac, fl].every((x) => isNum(x) && x > 0)) {
    throw new RangeError("Biometria inválida");
  }
  return 10.85 + 0.06 * hc * fl + 0.67 * bpd + 0.168 * ac;
}

export function formatWeeksDays(weeks: number): string {
  const totalDays = Math.round(weeks * 7);
  const w = Math.floor(totalDays / 7);
  const d = totalDays % 7;
  return `${w} semana${w === 1 ? "" : "s"} e ${d} dia${d === 1 ? "" : "s"}`;
}

/** IG pela DUM na data do exame (datas ISO yyyy-mm-dd), em semanas decimais. */
export function gestationalAgeFromLmp(lmpIso: string, examIso: string): number {
  const lmp = Date.parse(`${lmpIso}T00:00:00Z`);
  const exam = Date.parse(`${examIso}T00:00:00Z`);
  if (!Number.isFinite(lmp) || !Number.isFinite(exam)) throw new RangeError("Data inválida");
  const days = Math.round((exam - lmp) / 86_400_000);
  if (days < 0 || days > 45 * 7) throw new RangeError("DUM fora do intervalo plausível");
  return days / 7;
}

/** Data provável do parto (Naegele: DUM + 280 dias). */
export function dueDateFromLmp(lmpIso: string): string {
  const lmp = Date.parse(`${lmpIso}T00:00:00Z`);
  if (!Number.isFinite(lmp)) throw new RangeError("Data inválida");
  return new Date(lmp + 280 * 86_400_000).toISOString().slice(0, 10);
}

export function formatDateBR(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
