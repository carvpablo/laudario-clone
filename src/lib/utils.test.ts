import { describe, expect, it } from "vitest";
import { formatCpf, isValidCpf, maskPatientName } from "./utils";

describe("utils", () => {
  it("valida CPFs válidos e rejeita inválidos", () => {
    expect(isValidCpf("12345678909")).toBe(true);
    expect(isValidCpf("123.456.789-09")).toBe(true);
    expect(isValidCpf("11111111111")).toBe(false);
    expect(isValidCpf("12345678900")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("formata CPF", () => {
    expect(formatCpf("12345678909")).toBe("123.456.789-09");
    expect(formatCpf(null)).toBe("—");
  });

  it("mascara nome do paciente para LGPD", () => {
    expect(maskPatientName("Maria Fernanda Oliveira")).toBe("Maria F*** O***");
    expect(maskPatientName("João")).toBe("J***");
  });
});
