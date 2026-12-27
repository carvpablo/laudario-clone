import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { assertUser, AuthError } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/audit";
import { getObject } from "@/lib/server/storage";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await assertUser();
    const { id } = await ctx.params;

    const report = await prisma.report.findUnique({
      where: { id },
      select: { id: true, status: true, pdfStorageKey: true, verificationCode: true },
    });

    if (!report) return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });
    if (!report.pdfStorageKey) {
      return NextResponse.json({ error: "PDF disponível apenas após finalização do laudo" }, { status: 400 });
    }

    const bytes = await getObject(report.pdfStorageKey);
    await logAudit({
      userId: user.id,
      action: "PDF_DOWNLOAD",
      entityType: "report",
      entityId: report.id,
    });

    const filename = `laudo-${report.verificationCode || report.id.slice(0, 8)}.pdf`;
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[GET /api/reports/[id]/pdf]", err);
    return NextResponse.json({ error: "Erro ao baixar PDF" }, { status: 500 });
  }
}
