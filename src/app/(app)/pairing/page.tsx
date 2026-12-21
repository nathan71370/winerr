import { requireUserId } from "@/auth/require-user";
import { getAIProvider } from "@/ai";
import { getUserAIConfig } from "@/settings/queries";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { PairingForm } from "./PairingForm";

export default async function PairingPage() {
  const userId = await requireUserId();
  const t = await getT();
  const hasAI = !!getAIProvider(await getUserAIConfig(userId));
  return (
    <div className="page page-narrow">
      <header className="top">
        <h1>{t.pairing.title}</h1>
        <TopTools />
      </header>
      <p className="muted pairing-lead">{t.pairing.lead}</p>
      <PairingForm hasAI={hasAI} />
    </div>
  );
}
