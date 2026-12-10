import { requireUser } from "@/lib/auth";
import { providerLabel, resolveAi } from "@/lib/ai/provider";
import { SettingsClient } from "@/components/settings-client";

export const metadata = { title: "Settings — Recall" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const label = providerLabel(resolveAi(user));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-muted">Your profile, your study goal, and the AI provider you trust.</p>
      </header>

      <SettingsClient
        name={user.name}
        email={user.email}
        dailyGoal={user.dailyGoal}
        provider={user.aiProvider}
        model={user.aiModel ?? ""}
        hasKey={Boolean(user.aiApiKey)}
        baseUrl={user.aiBaseUrl ?? ""}
        providerLabel={label}
      />
    </div>
  );
}
