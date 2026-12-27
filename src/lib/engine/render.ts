import { collectFields, computeCalculations, withContext, type ReportContext } from "./calculations";
import { capitalizeSentence, evaluateCondition, interpolate, MISSING, type Scope } from "./expressions";
import type { Answers, CalcResult, Calculations, FieldDef, TemplateDefinition, TextBlock } from "./types";

export interface RenderedSection {
  title?: string;
  paragraphs: string[];
}

export interface RenderedReport {
  title: string;
  calculations: Calculations;
  sections: RenderedSection[];
  conclusion: string[];
  /** Fragmento HTML (seguro/escapado) com o corpo do laudo. */
  html: string;
  conclusionText: string;
  /** Quantidade de lacunas ("___") ainda não preenchidas. */
  missingCount: number;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBlocks(blocks: TextBlock[], scope: Scope): string[] {
  const out: string[] = [];
  for (const block of blocks) {
    if (!evaluateCondition(block.when, scope)) continue;

    if ("forEach" in block) {
      const field = scope.fields.get(block.forEach);
      const items = Array.isArray(scope.answers[block.forEach])
        ? (scope.answers[block.forEach] as Record<string, unknown>[])
        : [];
      const itemCalcs = (scope.calc[block.forEach] as Record<string, CalcResult>[] | undefined) ?? [];
      const itemFields = new Map<string, FieldDef>();
      if (field?.type === "repeater") for (const f of field.fields) itemFields.set(f.id, f);

      const lines: string[] = [];
      items.forEach((item, i) => {
        const itemScope: Scope = {
          answers: item,
          calc: itemCalcs[i] ?? {},
          fields: itemFields,
          index: i + 1,
          root: scope,
        };
        if (!evaluateCondition(block.itemWhen, itemScope)) return;
        lines.push(capitalizeSentence(interpolate(block.item, itemScope)));
      });

      if (lines.length === 0) {
        if (block.empty) out.push(capitalizeSentence(interpolate(block.empty, scope)));
        continue;
      }
      if (block.intro) out.push(capitalizeSentence(interpolate(block.intro, scope)));
      out.push(...lines);
      continue;
    }

    const text = interpolate(block.text, scope).trim();
    if (text) out.push(capitalizeSentence(text));
  }
  return out;
}

export function renderReport(
  template: Pick<TemplateDefinition, "title" | "schema" | "textRules">,
  answers: Answers,
  ctx: ReportContext = {},
): RenderedReport {
  const calculations = computeCalculations(template.schema, answers, ctx);
  const fields: Map<string, FieldDef> = collectFields(template.schema);
  const scope: Scope = { answers: withContext(answers, ctx), calc: calculations, fields };

  const sections: RenderedSection[] = [];
  for (const sec of template.textRules.sections) {
    if (!evaluateCondition(sec.when, scope)) continue;
    const paragraphs = renderBlocks(sec.blocks, scope);
    if (paragraphs.length) sections.push({ title: sec.title, paragraphs });
  }

  let conclusion = renderBlocks(template.textRules.conclusion, scope);
  if (conclusion.length === 0 && template.textRules.conclusionFallback) {
    conclusion = [capitalizeSentence(interpolate(template.textRules.conclusionFallback, scope))];
  }

  const html = buildHtml(template.title, sections, conclusion);
  const all = [...sections.flatMap((s) => s.paragraphs), ...conclusion].join("\n");
  const missingCount = all.split(MISSING).length - 1;

  return {
    title: template.title,
    calculations,
    sections,
    conclusion,
    html,
    conclusionText: conclusion.join("\n"),
    missingCount,
  };
}

function buildHtml(title: string, sections: RenderedSection[], conclusion: string[]): string {
  const parts: string[] = [];
  parts.push(`<h1 class="report-title">${escapeHtml(title)}</h1>`);
  for (const s of sections) {
    parts.push(`<section class="report-section">`);
    if (s.title) parts.push(`<h2>${escapeHtml(s.title)}</h2>`);
    for (const p of s.paragraphs) parts.push(`<p>${highlightMissing(escapeHtml(p))}</p>`);
    parts.push(`</section>`);
  }
  if (conclusion.length) {
    parts.push(`<section class="report-conclusion"><h2>Impressão diagnóstica</h2>`);
    for (const c of conclusion) parts.push(`<p>${highlightMissing(escapeHtml(c))}</p>`);
    parts.push(`</section>`);
  }
  return parts.join("\n");
}

function highlightMissing(s: string): string {
  return s.split(MISSING).join(`<mark class="report-missing">${MISSING}</mark>`);
}
