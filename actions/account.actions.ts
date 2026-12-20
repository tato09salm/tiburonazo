"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function updateProfile(data: { firstName: string; lastName: string; phone?: string }) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("No autorizado");

    await prisma.user.update({
        where: { id: session.user.id },
        data: {
            firstName: data.firstName.trim() || null,
            lastName: data.lastName.trim() || null,
            phone: data.phone?.trim() || null,
        },
    });

    revalidatePath("/cuenta");
}