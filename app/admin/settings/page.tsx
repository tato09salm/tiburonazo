import { getExploreSettings, getTopBarSettings } from "@/actions/settings.actions";
import { SettingsShell } from "@/components/admin/settings/SettingsShell";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [cards, topBar] = await Promise.all([
    getExploreSettings(),
    getTopBarSettings(),
  ]);

  return (
    <div className="max-w-7xl mx-auto pb-12">
      <SettingsShell initialCards={cards} initialTopBar={topBar} />
    </div>
  );
}
