/** Utilitários compartilhados (cliente e servidor). */

export function onlyDigits(v: string): string {
  return v.replace(/\D/g, "");
}

export function formatCpf(cpf: string | null | undefined): string {
  if (!cpf) return "—";
  const d = onlyDigits(cpf);
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function maskCpf(cpf: string | null | undefined): string {
  if (!cpf) return "—";
  const d = onlyDigits(cpf);
  if (d.length !== 11) return "***";
  return `***.***.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Validação matemática do CPF brasileiro. */
export function isValidCpf(raw: string): boolean {
  const d = onlyDigits(raw);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(d[i]) * (10 - i);
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  if (check !== Number(d[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(d[i]) * (11 - i);
  check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return check === Number(d[10]);
}

export function formatDateISO(date: Date | string): string {
  if (typeof date === "string") return date.slice(0, 10);
  return date.toISOString().slice(0, 10);
}

export function formatDateBR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const iso = formatDateISO(date);
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function formatDateTimeBR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function calcAgeYears(birthDate: Date | string, atDate?: Date | string): number {
  const b = new Date(`${formatDateISO(birthDate)}T00:00:00Z`);
  const a = atDate ? new Date(`${formatDateISO(atDate)}T00:00:00Z`) : new Date();
  let age = a.getUTCFullYear() - b.getUTCFullYear();
  const m = a.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && a.getUTCDate() < b.getUTCDate())) age--;
  return Math.max(0, age);
}

/** Mascara o nome completo para exibição pública parcial (LGPD): "Maria F*** O***". */
export function maskPatientName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0]?.[0] ? `${parts[0][0]}***` : "***";
  return parts
    .map((p, idx) => (idx === 0 ? p : `${p[0]}***`))
    .join(" ");
}

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Rascunho",
  FINALIZED: "Finalizado",
  AMENDED: "Retificado",
};
