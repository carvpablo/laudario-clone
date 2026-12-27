import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { AppShell } from "@/components/AppShell";
import { DashboardClient } from "@/components/DashboardClient";

export default async function HomePage() {
  const user = await requireUser();
  const doctorScope = user.role === "DOCTOR" ? { doctorId: user.id } : {};

  const [reports, draftsCount, finalizedCount, patientsCount] = await Promise.all([
    prisma.report.findMany({
      where: doctorScope,
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        patient: { select: { fullName: true } },
        template: { select: { title: true, modality: true } },
        doctor: { select: { name: true } },
      },
    }),
    prisma.report.count({ where: { ...doctorScope, status: "DRAFT" } }),
    prisma.report.count({ where: { ...doctorScope, status: { in: ["FINALIZED", "AMENDED"] } } }),
    prisma.patient.count(),
  ]);

  const items = reports.map((r) => ({
    id: r.id,
    status: r.status,
    examDate: r.examDate.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    verificationCode: r.verificationCode,
    patientName: r.patient.fullName,
    templateTitle: r.template.title,
    modality: r.template.modality,
    doctorName: r.doctor.name,
  }));

  return (
    <AppShell user={user}>
      <DashboardClient
        reports={items}
        counts={{ drafts: draftsCount, finalized: finalizedCount, patients: patientsCount }}
        showDoctorColumn={user.role !== "DOCTOR"}
      />
    </AppShell>
  );
}
