import "server-only";
import { existsSync } from "node:fs";
import { chromium, type Browser } from "playwright-core";

let browserPromise: Promise<Browser> | null = null;

const KNOWN_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
];

function detectExecutablePath(): string | undefined {
  if (process.env.PDF_BROWSER_PATH && existsSync(process.env.PDF_BROWSER_PATH)) {
    return process.env.PDF_BROWSER_PATH;
  }
  const localAppData = process.env.LOCALAPPDATA;
  const candidates = [
    ...KNOWN_PATHS,
    ...(localAppData
      ? [
          `${localAppData}\\Google\\Chrome\\Application\\chrome.exe`,
          `${localAppData}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe`,
        ]
      : []),
  ];
  return candidates.find((p) => existsSync(p));
}

async function launch(): Promise<Browser> {
  const args = ["--disable-dev-shm-usage"];
  const explicitPath = process.env.PDF_BROWSER_PATH || undefined;
  if (explicitPath) {
    return chromium.launch({ headless: true, executablePath: explicitPath, args });
  }

  const preferredChannel = process.env.PDF_BROWSER_CHANNEL || undefined;
  const channels = Array.from(new Set([preferredChannel, "chrome", "msedge"].filter(Boolean) as string[]));

  for (const channel of channels) {
    try {
      return await chromium.launch({ headless: true, channel, args });
    } catch {
      // tenta o próximo canal ou executável detectado
    }
  }

  const detected = detectExecutablePath();
  if (detected) {
    return chromium.launch({ headless: true, executablePath: detected, args });
  }

  return chromium.launch({ headless: true, args });
}

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = launch().catch((err) => {
      browserPromise = null;
      throw err;
    });
  }
  const b = await browserPromise;
  if (!b.isConnected()) {
    browserPromise = null;
    return getBrowser();
  }
  return b;
}

/** Renderiza HTML → PDF (A4) usando um Chromium headless. */
export async function htmlToPdf(html: string): Promise<Uint8Array> {
  const browser = await getBrowser();
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    // Bloqueia qualquer requisição externa: o documento é autocontido.
    await page.route("**/*", (route) =>
      route.request().url().startsWith("data:") ? route.continue() : route.abort(),
    );
    await page.setContent(html, { waitUntil: "load" });
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    return new Uint8Array(pdf);
  } finally {
    await context.close();
  }
}
