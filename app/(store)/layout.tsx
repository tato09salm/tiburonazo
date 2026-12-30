import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/store/CartDrawer";
import { getActiveSections } from "@/actions/section.actions";
import { getTopBarSettings } from "@/actions/settings.actions";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [sections, topBar] = await Promise.all([
    getActiveSections(),
    getTopBarSettings(),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header initialSections={sections} topBar={topBar} />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
