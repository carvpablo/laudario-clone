import { getCurrentUser } from "@/lib/server/auth";
import { AppShell } from "@/components/AppShell";
import { VerifyClient } from "@/components/VerifyClient";

export default async function ValidarCodePage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, user] = await Promise.all([params, getCurrentUser()]);
  const decoded = decodeURIComponent(code);

  if (user) {
    return (
      <AppShell user={user}>
        <VerifyClient initialCode={decoded} isAuthenticated />
      </AppShell>
    );
  }

  return <VerifyClient initialCode={decoded} />;
}
