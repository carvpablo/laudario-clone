import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { AppShell } from "@/components/AppShell";
import { PatientsClient } from "@/components/PatientsClient";

export default async function PacientesPage() {
  const user = await requireUser();
  const rows = await prisma.patient.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { _count: { select: { reports: true } } },
  });

  const initialPatients = rows.map((p) => ({
    id: p.id,
    fullName: p.fullName,
    cpf: p.cpf,
    birthDate: p.birthDate.toISOString(),
    biologicalSex: p.biologicalSex,
    phone: p.phone,
    reportCount: p._count.reports,
  }));

  return (
    <AppShell user={user}>
      <PatientsClient initialPatients={initialPatients} />
    </AppShell>
  );
}
