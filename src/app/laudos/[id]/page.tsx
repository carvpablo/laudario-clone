import { notFound } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { logAudit } from "@/lib/server/audit";
import { AppShell } from "@/components/AppShell";
import { ReportEditor, type EditorReportData } from "@/components/ReportEditor";
import type { Answers, TemplateSchema, TextRules } from "@/lib/engine/types";
import { formatDateISO } from "@/lib/utils";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const report = await prisma.report.findUnique({
    where: { id },
    include: {
      patient: true,
      template: true,
      doctor: { select: { id: true, name: true, crm: true, crmUf: true, rqe: true } },
      amendments: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { name: true } } },
      },
    },
  });

  if (!report) notFound();

  await logAudit({ userId: user.id, action: "REPORT_VIEW", entityType: "report", entityId: report.id });

  const snapshot = report.templateSnapshot as { schema?: TemplateSchema; textRules?: TextRules } | null;

  const data: EditorReportData = {
    id: report.id,
    status: report.status,
    examDate: formatDateISO(report.examDate),
    answers: (report.answersJson ?? {}) as Answers,
    renderedHtml: report.renderedHtml,
    conclusionText: report.conclusionText,
    verificationCode: report.verificationCode,
    contentHash: report.contentHash,
    finalizedAt: report.finalizedAt?.toISOString() ?? null,
    template: {
      id: report.template.id,
      slug: report.template.slug,
      title: report.template.title,
      modality: report.template.modality,
      version: report.templateVersion,
      schema: (snapshot?.schema ?? report.template.schemaJson) as unknown as TemplateSchema,
      textRules: (snapshot?.textRules ?? report.template.textRulesJson) as unknown as TextRules,
    },
    patient: {
      id: report.patient.id,
      fullName: report.patient.fullName,
      birthDate: formatDateISO(report.patient.birthDate),
      biologicalSex: report.patient.biologicalSex,
    },
    doctor: report.doctor,
    amendments: report.amendments.map((a) => ({
      id: a.id,
      reason: a.reason,
      createdAt: a.createdAt.toISOString(),
      authorName: a.author.name,
    })),
  };

  return (
    <AppShell user={user} fullWidth>
      <ReportEditor report={data} userRole={user.role} currentUserId={user.id} />
    </AppShell>
  );
}
