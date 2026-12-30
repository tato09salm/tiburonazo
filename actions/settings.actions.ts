"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
  readExploreConfigFile,
  writeExploreConfigFile,
  resolveCardConfig,
  type ExploreCardConfig,
} from "@/lib/explore-config";
import {
  readTopBarConfig,
  writeTopBarConfig,
  type TopBarConfig,
} from "@/lib/topbar-config";

export interface MergedExploreSection extends ExploreCardConfig {
  id: string;
  name: string;
}

export async function getExploreSettings(): Promise<MergedExploreSection[]> {
  const sections = await prisma.section.findMany({
    where: { isActive: true },
    orderBy: { order: "asc" },
  });

  const savedMap = readExploreConfigFile();

  return sections
    .filter((s) => s.slug.toLowerCase() !== "outlet")
    .map((sec, idx) => {
      const cfg = resolveCardConfig(sec.slug, idx, savedMap);
      return {
        ...cfg,
        id: sec.id,
        name: sec.name,
        slug: sec.slug,
      };
    })
    .sort((a, b) => a.order - b.order)
    .slice(0, 5);
}

export async function saveExploreSettings(cards: ExploreCardConfig[]) {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || role !== "ADMIN") {
    throw new Error("No autorizado");
  }

  writeExploreConfigFile(cards);
  revalidatePath("/");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function getTopBarSettings(): Promise<TopBarConfig> {
  return readTopBarConfig();
}

export async function saveTopBarSettings(config: TopBarConfig) {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || role !== "ADMIN") {
    throw new Error("No autorizado");
  }

  writeTopBarConfig(config);
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  return { ok: true };
}
