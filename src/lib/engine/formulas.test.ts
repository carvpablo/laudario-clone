import { describe, expect, it } from "vitest";
import {
  biradsSuggestion,
  dueDateFromLmp,
  ellipsoidVolume,
  formatWeeksDays,
  gestationalAgeFromLmp,
  hadlockEfw,
  hadlockGestationalAge,
  parseLocaleNumber,
  round,
  tirads,
} from "./formulas";

describe("parseLocaleNumber", () => {
  it("aceita vírgula e ponto decimais", () => {
    expect(parseLocaleNumber("1,5")).toBe(1.5);
    expect(parseLocaleNumber("1.5")).toBe(1.5);
    expect(parseLocaleNumber(" 2 ")).toBe(2);
    expect(parseLocaleNumber(3)).toBe(3);
  });
  it("retorna null para entradas inválidas", () => {
    expect(parseLocaleNumber("")).toBeNull();
    expect(parseLocaleNumber("abc")).toBeNull();
    expect(parseLocaleNumber(null)).toBeNull();
  });
});

describe("ellipsoidVolume", () => {
  it("usa o coeficiente 0,523", () => {
    expect(round(ellipsoidVolume(5, 2, 2), 2)).toBe(10.46);
  });
  it("rejeita valores não positivos", () => {
    expect(() => ellipsoidVolume(0, 2, 2)).toThrow();
    expect(() => ellipsoidVolume(-1, 2, 2)).toThrow();
  });
});

describe("ACR TI-RADS", () => {
  const base = { shape: "wider", margin: "smooth", foci: ["none"] } as const;

  it("TR1 para cisto anecoico", () => {
    const r = tirads({ ...base, composition: "cystic", echogenicity: "anechoic", foci: [...base.foci] });
    expect(r.points).toBe(0);
    expect(r.category).toBe("TR1");
  });

  it("espongiforme não soma pontos das demais categorias", () => {
    const r = tirads({ composition: "spongiform", echogenicity: "hypoechoic", shape: "taller", margin: "lobulated_irregular", foci: ["punctate"] });
    expect(r.points).toBe(0);
    expect(r.level).toBe(1);
  });

  it("TR2 para misto isoecoico", () => {
    expect(tirads({ ...base, composition: "mixed", echogenicity: "isoechoic", foci: [] }).category).toBe("TR2");
  });

  it("TR3 para misto hipoecoico", () => {
    const r = tirads({ ...base, composition: "mixed", echogenicity: "hypoechoic", foci: [], maxDiameterCm: 2.6 });
    expect(r.category).toBe("TR3");
    expect(r.recommendation).toMatch(/PAAF indicada/);
  });

  it("TR4 para sólido hipoecoico e recomenda PAAF ≥ 1,5 cm", () => {
    const r = tirads({ ...base, composition: "solid", echogenicity: "hypoechoic", foci: [], maxDiameterCm: 1.6 });
    expect(r.points).toBe(4);
    expect(r.category).toBe("TR4");
    expect(r.recommendation).toMatch(/PAAF indicada/);
  });

  it("TR4 entre 1,0 e 1,5 cm → seguimento", () => {
    const r = tirads({ ...base, composition: "solid", echogenicity: "hypoechoic", foci: [], maxDiameterCm: 1.2 });
    expect(r.recommendation).toMatch(/Seguimento/);
  });

  it("TR5 soma focos ecogênicos de forma aditiva", () => {
    const r = tirads({
      composition: "solid",
      echogenicity: "very_hypoechoic",
      shape: "taller",
      margin: "lobulated_irregular",
      foci: ["punctate", "macrocalcifications"],
      maxDiameterCm: 0.6,
    });
    expect(r.points).toBe(2 + 3 + 3 + 2 + 3 + 1);
    expect(r.category).toBe("TR5");
    expect(r.recommendation).toMatch(/Seguimento/);
  });

  it("pede o diâmetro quando ausente", () => {
    const r = tirads({ ...base, composition: "solid", echogenicity: "hypoechoic", foci: [] });
    expect(r.recommendation).toMatch(/Informar o maior diâmetro/);
  });
});

describe("BI-RADS (sugestão)", () => {
  it("cisto simples → 2", () => {
    expect(biradsSuggestion({ shape: "oval", orientation: "parallel", margin: "circumscribed", echo: "anechoic" }).category).toBe("2");
  });
  it("nódulo sólido oval circunscrito paralelo → 3", () => {
    expect(biradsSuggestion({ shape: "oval", orientation: "parallel", margin: "circumscribed", echo: "hypoechoic" }).category).toBe("3");
  });
  it("irregular, não paralelo e espiculado → 5", () => {
    expect(biradsSuggestion({ shape: "irregular", orientation: "not_parallel", margin: "spiculated", echo: "hypoechoic" }).category).toBe("5");
  });
  it("uma característica suspeita → 4A", () => {
    expect(biradsSuggestion({ shape: "oval", orientation: "parallel", margin: "indistinct", echo: "hypoechoic" }).category).toBe("4A");
  });
});

describe("Hadlock", () => {
  it("peso fetal estimado", () => {
    expect(Math.round(hadlockEfw(8.5, 31, 30, 6.5))).toBe(2311);
  });
  it("idade gestacional por 4 parâmetros", () => {
    expect(round(hadlockGestationalAge(8.5, 31, 30, 6.5), 3)).toBe(33.675);
  });
  it("formata semanas e dias", () => {
    expect(formatWeeksDays(33.675)).toBe("33 semanas e 5 dias");
    expect(formatWeeksDays(20)).toBe("20 semanas e 0 dias");
  });
});

describe("DUM", () => {
  it("IG cronológica", () => {
    expect(gestationalAgeFromLmp("2026-01-01", "2026-05-21")).toBe(20);
  });
  it("DPP (Naegele)", () => {
    expect(dueDateFromLmp("2026-01-01")).toBe("2026-10-08");
  });
  it("rejeita DUM futura", () => {
    expect(() => gestationalAgeFromLmp("2026-06-01", "2026-05-01")).toThrow();
  });
});
