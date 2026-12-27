/**
 * Tipos do motor de templates dinâmicos.
 *
 * Um template é composto por:
 *  - schema_json      → seções, campos, opções, unidades e cálculos
 *  - text_rules_json  → regras de montagem do texto do laudo e da conclusão
 *
 * Todo o código em `src/lib/engine` é puro (sem I/O) e é compartilhado entre
 * o frontend (prévia em tempo real) e o backend (validação/finalização).
 */

export type OptionDef =
  | string
  | {
      value: string;
      label: string;
      /** Como a opção aparece no texto do laudo (padrão: label). */
      text?: string;
    };

interface BaseField {
  id: string;
  label?: string;
  required?: boolean;
  help?: string;
  /** Exibe o campo apenas se a condição for verdadeira. */
  showIf?: Condition;
  /** Largura na grade do formulário (1 a 4 colunas). */
  width?: 1 | 2 | 3 | 4;
}

export interface SelectField extends BaseField {
  type: "select";
  options: OptionDef[];
  default?: string;
}

export interface MultiSelectField extends BaseField {
  type: "multiselect";
  options: OptionDef[];
  default?: string[];
}

export interface NumberField extends BaseField {
  type: "number";
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  /** Alerta (não bloqueia) — útil para detectar mm digitado em campo em cm. */
  warnIfGreaterThan?: number;
  warnIfLessThan?: number;
  default?: number;
}

export interface TextField extends BaseField {
  type: "text" | "textarea";
  default?: string;
  maxLength?: number;
}

export interface BooleanField extends BaseField {
  type: "boolean";
  default?: boolean;
}

export interface DateField extends BaseField {
  type: "date";
  default?: string;
}

export interface RepeaterField extends BaseField {
  type: "repeater";
  fields: LeafField[];
  /** Rótulo de cada item (ex.: "Nódulo"). */
  itemLabel?: string;
  maxItems?: number;
}

export type LeafField =
  | SelectField
  | MultiSelectField
  | NumberField
  | TextField
  | BooleanField
  | DateField;

export type FieldDef = LeafField | RepeaterField;

export interface SectionDef {
  id: string;
  title: string;
  fields: FieldDef[];
  showIf?: Condition;
}

/** Definição de um cálculo determinístico. */
export interface CalculationDef {
  id: string;
  /** Nome da função no registro de cálculos (ver calculations.ts). */
  fn: string;
  /** Mapeia parâmetro da função → caminho do valor (campo ou `calc.x`). */
  args: Record<string, string | string[]>;
  label?: string;
}

export interface TemplateSchema {
  sections: SectionDef[];
  /** Cálculos globais, avaliados em ordem (podem depender de cálculos anteriores). */
  calculations?: CalculationDef[];
  /** Cálculos por item de repeater: { repeaterId: [...] }. */
  itemCalculations?: Record<string, CalculationDef[]>;
}

// ---------------------------------------------------------------------------
// Condições
// ---------------------------------------------------------------------------

export type ConditionOp =
  | "eq"
  | "neq"
  | "in"
  | "nin"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "filled"
  | "empty"
  | "includes"
  | "count_gt";

export type Condition =
  | { field: string; op: ConditionOp; value?: unknown }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

// ---------------------------------------------------------------------------
// Regras de texto
// ---------------------------------------------------------------------------

export type TextBlock =
  | { text: string; when?: Condition }
  | {
      forEach: string;
      /** Texto de cada item (escopo do item: campos do item, `calc.x`, `index`). */
      item: string;
      /** Filtra itens (escopo do item). */
      itemWhen?: Condition;
      when?: Condition;
      intro?: string;
      empty?: string;
    };

export interface TextSection {
  title?: string;
  when?: Condition;
  blocks: TextBlock[];
}

export interface TextRules {
  sections: TextSection[];
  conclusion: TextBlock[];
  /** Usado se nenhuma regra de conclusão gerar texto. */
  conclusionFallback?: string;
}

// ---------------------------------------------------------------------------
// Valores
// ---------------------------------------------------------------------------

export type AnswerValue =
  | string
  | number
  | boolean
  | string[]
  | null
  | undefined
  | Record<string, unknown>[];

export type Answers = Record<string, AnswerValue>;

export interface CalcResult {
  value: number | string | null;
  /** Texto pronto para o laudo (ex.: "12,4"). */
  display: string;
  unit?: string;
  details?: string;
  warnings?: string[];
}

export interface Calculations {
  [id: string]: CalcResult | Record<string, CalcResult>[];
}

export interface TemplateDefinition {
  slug: string;
  title: string;
  modality: string;
  version: number;
  schema: TemplateSchema;
  textRules: TextRules;
}
