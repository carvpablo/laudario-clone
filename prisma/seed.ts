import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { BUILTIN_TEMPLATES } from "../src/lib/templates";
import type { Prisma } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@laudos.local";
  const adminPass = process.env.SEED_ADMIN_PASSWORD || "admin123";

  // 1. Usuários iniciais (Admin, Médico e Digitadora para testes do MVP)
  const adminHash = await bcrypt.hash(adminPass, 10);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Administrador do Sistema",
      email: adminEmail,
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });

  const doctorHash = await bcrypt.hash("medico123", 10);
  await prisma.user.upsert({
    where: { email: "medico@laudos.local" },
    update: {},
    create: {
      name: "Dr. Carlos Eduardo Silva",
      email: "medico@laudos.local",
      passwordHash: doctorHash,
      role: "DOCTOR",
      crm: "123456",
      crmUf: "SP",
      rqe: "54321",
    },
  });

  const typistHash = await bcrypt.hash("digitadora123", 10);
  await prisma.user.upsert({
    where: { email: "digitadora@laudos.local" },
    update: {},
    create: {
      name: "Ana Paula Souza",
      email: "digitadora@laudos.local",
      passwordHash: typistHash,
      role: "TYPIST",
    },
  });

  // 2. Modelos de exame (templates dinâmicos)
  for (const tpl of BUILTIN_TEMPLATES) {
    await prisma.examTemplate.upsert({
      where: { slug: tpl.slug },
      update: {
        title: tpl.title,
        modality: tpl.modality,
        version: tpl.version,
        schemaJson: tpl.schema as unknown as Prisma.InputJsonValue,
        textRulesJson: tpl.textRules as unknown as Prisma.InputJsonValue,
      },
      create: {
        slug: tpl.slug,
        title: tpl.title,
        modality: tpl.modality,
        version: tpl.version,
        schemaJson: tpl.schema as unknown as Prisma.InputJsonValue,
        textRulesJson: tpl.textRules as unknown as Prisma.InputJsonValue,
      },
    });
  }

  // 3. Paciente de demonstração
  await prisma.patient.upsert({
    where: { cpf: "12345678909" },
    update: {},
    create: {
      fullName: "Maria Fernanda Oliveira",
      cpf: "12345678909",
      birthDate: new Date("1988-04-15T00:00:00Z"),
      biologicalSex: "F",
      phone: "(11) 99999-0000",
    },
  });

  console.log("Seed concluído: usuários, 4 templates de US e paciente de demonstração.");
}

main()
  .catch((e) => {
    console.error("Erro no seed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
