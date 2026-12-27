import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Armazenamento privado de arquivos.
 * MVP: disco local fora da pasta pública. Em produção, troque por S3/R2
 * mantendo a mesma interface (put/get) e servindo via URLs assinadas.
 */
function baseDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.STORAGE_DIR || "./storage");
}

function safePath(key: string) {
  if (!/^[a-zA-Z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("Chave de armazenamento inválida");
  const full = path.resolve(/*turbopackIgnore: true*/ baseDir(), key);
  if (!full.startsWith(baseDir() + path.sep)) throw new Error("Chave fora do diretório de armazenamento");
  return full;
}

export async function putObject(key: string, data: Uint8Array): Promise<string> {
  const full = safePath(key);
  await mkdir(path.dirname(full), { recursive: true });
  // flag "wx": nunca sobrescreve um arquivo existente (imutabilidade)
  await writeFile(full, data, { flag: "wx" });
  return key;
}

export async function getObject(key: string): Promise<Buffer> {
  return readFile(safePath(key));
}
