import { getCurrentUser } from "@/lib/server/auth";
import { AppShell } from "@/components/AppShell";
import { VerifyClient } from "@/components/VerifyClient";

export default async function ValidarPage() {
  const user = await getCurrentUser();

  if (user) {
    return (
      <AppShell user={user}>
        <VerifyClient isAuthenticated />
      </AppShell>
    );
  }

  return <VerifyClient />;
}
