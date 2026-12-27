import { describe, expect, it } from "vitest";
import { usTireoide } from "../templates/us-tireoide";
import { usMama } from "../templates/us-mama";
import { usObstetrico } from "../templates/us-obstetrico";
import { usAbdomeTotal } from "../templates/us-abdome-total";
import { BUILTIN_TEMPLATES } from "../templates";
import { CALC_REGISTRY } from "./calculations";
import { renderReport } from "./render";
import { buildDefaultAnswers, parseAnswers, validateAnswers } from "./validation";
import type { Answers, CalcResult, FieldDef } from "./types";

const thyroidNormal: Answers = {
  ...buildDefaultAnswers(usTireoide.schema),
  istmo: 0.3,
  ld_comprimento: 4.5,
  ld_largura: 1.5,
  ld_espessura: 1.4,
  le_comprimento: 4.4,
  le_largura: 1.4,
  le_espessura: 1.3,
};

describe("integridade dos templates", () => {
  for (const t of BUILTIN_TEMPLATES) {
    it(`${t.slug}: ids únicos e funções de cálculo conhecidas`, () => {
      const ids = new Set<string>();
      const visit = (f: FieldDef) => {
        expect(ids.has(f.id), `id duplicado: ${f.id}`).toBe(false);
        ids.add(f.id);
      };
      t.schema.sections.forEach((s) => s.fields.forEach(visit));
      for (const c of t.schema.calculations ?? []) expect(CALC_REGISTRY[c.fn]).toBeDefined();
      for (const defs of Object.values(t.schema.itemCalculations ?? {}))
        for (const c of defs) expect(CALC_REGISTRY[c.fn]).toBeDefined();
    });

    it(`${t.slug}: renderiza com respostas padrão sem lançar erros`, () => {
      const r = renderReport(t, buildDefaultAnswers(t.schema), { examDate: "2026-05-21", patientSex: "F" });
      expect(r.html).toContain(t.title);
    });
  }
});

describe("tireoide", () => {
  it("calcula volumes e gera texto normal", () => {
    const r = renderReport(usTireoide, thyroidNormal, { patientSex: "F" });
    const ld = r.calculations.ld_volume as CalcResult;
    expect(ld.value).toBe(4.9); // 0.523 * 4.5 * 1.5 * 1.4 = 4.94
    expect((r.calculations.total_volume as CalcResult).value).toBe(9.1);
    expect(r.missingCount).toBe(0);
    expect(r.html).toContain("Lobo direito medindo 4,5 x 1,5 x 1,4 cm");
    expect(r.html).toContain("Não foram identificados nódulos tireoidianos.");
    expect(r.conclusionText).toBe("Tireoide de dimensões e aspecto ecográfico dentro dos limites da normalidade.");
  });

  it("classifica nódulos com TI-RADS e lista na conclusão", () => {
    const answers: Answers = {
      ...thyroidNormal,
      nodulos: [
        {
          localizacao: "terço médio do lobo direito",
          composicao: "solid",
          ecogenicidade: "hypoechoic",
          forma: "wider",
          margens: "smooth",
          focos: ["none"],
          d1: 1.6,
          d2: 1.2,
          d3: 1.0,
        },
      ],
    };
    const r = renderReport(usTireoide, answers, { patientSex: "F" });
    const items = r.calculations.nodulos as Record<string, CalcResult>[];
    expect(items[0].tirads.display).toBe("TR4");
    expect(items[0].maxDiam.value).toBe(1.6);
    expect(r.html).toContain("Nódulo 1: no terço médio do lobo direito, sólido, hipoecoico");
    expect(r.conclusionText).toContain("ACR TI-RADS TR4");
    expect(r.conclusionText).toContain("PAAF indicada");
    expect(r.conclusionText).not.toContain("dentro dos limites da normalidade");
  });

  it("indica aumento de volume conforme o sexo", () => {
    const big: Answers = { ...thyroidNormal, ld_comprimento: 6, ld_largura: 2.5, ld_espessura: 2.2, le_comprimento: 6, le_largura: 2.4, le_espessura: 2.1 };
    expect(renderReport(usTireoide, big, { patientSex: "F" }).conclusionText).toMatch(/Aumento do volume/);
  });

  it("marca lacunas quando faltam medidas", () => {
    const r = renderReport(usTireoide, buildDefaultAnswers(usTireoide.schema));
    expect(r.missingCount).toBeGreaterThan(0);
    expect(r.html).toContain('<mark class="report-missing">');
  });

  it("escapa HTML digitado pelo usuário", () => {
    const r = renderReport(usTireoide, { ...thyroidNormal, observacoes: "<script>alert(1)</script>" });
    expect(r.html).not.toContain("<script>");
    expect(r.html).toContain("&lt;script&gt;");
  });
});

describe("validação", () => {
  it("strict exige campos obrigatórios visíveis", () => {
    const issues = validateAnswers(usTireoide.schema, buildDefaultAnswers(usTireoide.schema), { strict: true });
    expect(issues.some((i) => i.path === "ld_comprimento" && i.level === "error")).toBe(true);
    // linfonodos_desc só é obrigatório se linfonodos = alterado
    expect(issues.some((i) => i.path === "linfonodos_desc")).toBe(false);
  });

  it("campo condicional passa a ser exigido quando visível", () => {
    const issues = validateAnswers(usTireoide.schema, { ...thyroidNormal, linfonodos: "alterado" }, { strict: true });
    expect(issues.some((i) => i.path === "linfonodos_desc")).toBe(true);
  });

  it("alerta provável erro de unidade (mm em campo cm)", () => {
    const issues = validateAnswers(usTireoide.schema, { ...thyroidNormal, ld_comprimento: 45 });
    expect(issues.some((i) => i.path === "ld_comprimento" && i.level === "error")).toBe(true); // > max 12
    const warn = validateAnswers(usTireoide.schema, { ...thyroidNormal, ld_comprimento: 9 });
    expect(warn.some((i) => i.path === "ld_comprimento" && i.level === "warning")).toBe(true);
  });

  it("valida itens de repeater", () => {
    const issues = validateAnswers(usTireoide.schema, { ...thyroidNormal, nodulos: [{ composicao: "xyz" }] }, { strict: true });
    expect(issues.some((i) => i.path === "nodulos.0.composicao" && i.message.includes("opção inválida"))).toBe(true);
    expect(issues.some((i) => i.path === "nodulos.0.d1")).toBe(true);
  });

  it("parseAnswers remove chaves desconhecidas e rejeita tipos errados", () => {
    const parsed = parseAnswers(usTireoide.schema, { ...thyroidNormal, hacker: "x" });
    expect(parsed).not.toHaveProperty("hacker");
    expect(() => parseAnswers(usTireoide.schema, { ld_comprimento: "abc" })).toThrow();
  });
});

describe("mama", () => {
  it("sugere BI-RADS por nódulo e usa a categoria final do médico", () => {
    const answers: Answers = {
      ...buildDefaultAnswers(usMama.schema),
      birads_final: "3",
      nodulos: [{ mama: "direita", hora: "10", forma: "oval", orientacao: "parallel", margens: "circumscribed", eco: "hypoechoic", posterior: "none", d1: 1, d2: 0.6 }],
    };
    const r = renderReport(usMama, answers);
    expect((r.calculations.nodulos as Record<string, CalcResult>[])[0].birads.display).toBe("3");
    expect(r.html).toContain("Nódulo 1 na mama direita, às 10 horas: oval");
    expect(r.html).toContain("medindo 1 x 0,6 cm.");
    expect(r.conclusionText).toContain("Categoria BI-RADS® 3");
    expect(r.conclusionText).toContain("controle ultrassonográfico em 6 meses");
    expect(r.missingCount).toBe(0);
  });
});

describe("obstétrico", () => {
  it("calcula peso, IG e compara com a DUM", () => {
    const answers: Answers = {
      ...buildDefaultAnswers(usObstetrico.schema),
      dum: "2025-10-01",
      bcf: 140,
      dbp: 8.5,
      cc: 31,
      ca: 30,
      cf: 6.5,
      ila: 12,
    };
    const r = renderReport(usObstetrico, answers, { examDate: "2026-05-21" });
    expect((r.calculations.peso as CalcResult).value).toBe(2311);
    expect(r.conclusionText).toContain("33 semanas e 5 dias");
    expect(r.conclusionText).toContain("Biometria compatível");
    expect(r.missingCount).toBe(0);
  });
});

describe("abdome total", () => {
  it("monta conclusão a partir dos achados", () => {
    const answers: Answers = {
      ...buildDefaultAnswers(usAbdomeTotal.schema),
      rd: 10.5,
      re: 10.8,
      figado_eco: "esteatose2",
      vesicula: "litiase",
      calculo_maior: 1.2,
      rins_achados: ["cisto_d"],
    };
    const r = renderReport(usAbdomeTotal, answers);
    expect(r.html).toContain("a maior medindo 1,2 cm");
    expect(r.conclusion).toEqual(["Esteatose hepática grau II.", "Colelitíase.", "Cisto cortical simples no rim direito."]);
  });

  it("usa a conclusão padrão quando normal", () => {
    const r = renderReport(usAbdomeTotal, { ...buildDefaultAnswers(usAbdomeTotal.schema), rd: 10, re: 10 });
    expect(r.conclusionText).toMatch(/dentro dos limites da normalidade/);
    expect(r.html).not.toContain("a maior medindo");
  });
});
