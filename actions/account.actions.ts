"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function updateProfile(data: {
  firstName: string;
  lastName: string;
  phone?: string;
  document?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("No autorizado");

  const cleanDoc = (data.document || "").replace(/\D/g, "").trim();
  if (cleanDoc && !/^(?:\d{8}|\d{11})$/.test(cleanDoc)) {
    throw new Error("El DNI debe tener 8 dígitos o el RUC 11 dígitos.");
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      firstName: data.firstName.trim() || null,
      lastName: data.lastName.trim() || null,
      phone: data.phone?.trim() || null,
      document: cleanDoc || null,
    },
  });

  revalidatePath("/cuenta");
  revalidatePath("/checkout");
}

export async function getCheckoutPrefillData() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const [user, lastOrder, lastPickupOrder, lastShalomOrder, defaultAddress] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          firstName: true,
          lastName: true,
          phone: true,
          document: true,
          role: true,
          wholesaleApplication: {
            select: { document: true, phone: true },
          },
        },
      }),
      prisma.order.findFirst({
        where: { userId: session.user.id },
        orderBy: { createdAt: "desc" },
        select: {
          document: true,
          firstName: true,
          lastName: true,
          phone: true,
        },
      }),
      prisma.order.findFirst({
        where: { userId: session.user.id, deliveryMethod: "PICKUP", pickupStoreId: { not: null } },
        orderBy: { createdAt: "desc" },
        select: { pickupStoreId: true },
      }),
      prisma.order.findFirst({
        where: { userId: session.user.id, deliveryMethod: "SHALOM_AGENCY" },
        orderBy: { createdAt: "desc" },
        select: { ubigeo: true, shalomAgency: true },
      }),
      prisma.address.findFirst({
        where: { userId: session.user.id },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        select: { id: true, phone: true, firstName: true, lastName: true, ubigeo: true },
      }),
    ]);

  return {
    role: user?.role || session.user.role || "CLIENTE",
    document:
      user?.document ||
      user?.wholesaleApplication?.document ||
      lastOrder?.document ||
      "",
    firstName:
      user?.firstName ||
      lastOrder?.firstName ||
      defaultAddress?.firstName ||
      "",
    lastName:
      user?.lastName ||
      lastOrder?.lastName ||
      defaultAddress?.lastName ||
      "",
    phone:
      user?.phone ||
      user?.wholesaleApplication?.phone ||
      defaultAddress?.phone ||
      lastOrder?.phone ||
      "",
    defaultAddressId: defaultAddress?.id || "",
    lastPickupStoreId: lastPickupOrder?.pickupStoreId || "",
    lastShalomUbigeo: lastShalomOrder?.ubigeo || defaultAddress?.ubigeo || "",
    lastShalomAgency: lastShalomOrder?.shalomAgency || "",
  };
}
