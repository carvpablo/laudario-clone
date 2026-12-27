import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { AppShell } from "@/components/AppShell";
import { UsersClient } from "@/components/UsersClient";

export default async function UsuariosPage() {
  const user = await requireUser(["ADMIN"]);
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      crm: true,
      crmUf: true,
      rqe: true,
      isActive: true,
    },
  });

  return (
    <AppShell user={user}>
      <UsersClient initialUsers={users} currentUserId={user.id} />
    </AppShell>
  );
}
