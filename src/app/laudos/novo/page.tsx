import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { AppShell } from "@/components/AppShell";
import { NewReportClient } from "@/components/NewReportClient";
import { formatDateISO } from "@/lib/utils";

export default async function NovoLaudoPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string }>;
}) {
  const user = await requireUser();
  const { patientId } = await searchParams;

  const isDoctor = user.role === "DOCTOR";

  const [patients, templates, doctors] = await Promise.all([
    prisma.patient.findMany({
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, cpf: true, birthDate: true },
    }),
    prisma.examTemplate.findMany({
      where: { isActive: true },
      orderBy: { title: "asc" },
      select: { id: true, slug: true, title: true, modality: true, version: true },
    }),
    isDoctor
      ? Promise.resolve([{ id: user.id, name: user.name, crm: user.crm, crmUf: user.crmUf }])
      : prisma.user.findMany({
          where: { isActive: true, role: "DOCTOR" },
          orderBy: { name: "asc" },
          select: { id: true, name: true, crm: true, crmUf: true },
        }),
  ]);

  return (
    <AppShell user={user}>
      <NewReportClient
        patients={patients.map((p) => ({
          ...p,
          birthDate: p.birthDate.toISOString(),
        }))}
        templates={templates}
        doctors={doctors}
        lockedDoctor={isDoctor ? { id: user.id, name: user.name, crm: user.crm, crmUf: user.crmUf } : null}
        defaultPatientId={patientId}
        defaultDoctorId={isDoctor ? user.id : doctors[0]?.id}
        todayIso={formatDateISO(new Date())}
      />
    </AppShell>
  );
}
