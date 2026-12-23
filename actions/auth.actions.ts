"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { Role, WholesaleStatus } from "@prisma/client";
import {
  getCompanyEmail,
  sendPasswordResetEmail,
  sendWholesaleRequestConfirmation,
  sendWholesaleRequestToCompany,
} from "@/lib/mail";
import {
  GOOGLE_ONBOARDING_COOKIE,
  GoogleOnboardingPayload,
  OneTimeLoginPayload,
  signPayload,
  verifyPayload,
} from "@/lib/signed-token";
import {
  clientRegistrationSchema,
  googleOnboardingSchema,
} from "@/lib/validations/user";

export async function sendPasswordResetCode(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return { error: "El correo electrónico no está asociado a ninguna cuenta" };
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutos

    await prisma.passwordReset.deleteMany({
      where: { email: normalizedEmail },
    });

    await prisma.passwordReset.create({
      data: {
        email: normalizedEmail,
        code,
        expiresAt,
      },
    });

    await sendPasswordResetEmail(normalizedEmail, code);

    return { success: true };
  } catch (error) {
    console.error("Error al enviar código de recuperación:", error);
    return { error: "No se pudo enviar el correo de recuperación" };
  }
}

export async function validateResetCode(email: string, code: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const resetRequest = await prisma.passwordReset.findFirst({
      where: {
        email: normalizedEmail,
        code,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (!resetRequest) {
      return { error: "El código es inválido o ha expirado" };
    }

    return { success: true };
  } catch (error) {
    console.error("Error al validar código:", error);
    return { error: "No se pudo validar el código" };
  }
}

export async function resetPassword(email: string, code: string, newPassword: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    if (newPassword.length < 8) {
      return { error: "La contraseña debe tener al menos 8 caracteres" };
    }
    const resetRequest = await prisma.passwordReset.findFirst({
      where: {
        email: normalizedEmail,
        code,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (!resetRequest) {
      return { error: "El código es inválido o ha expirado" };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { email: normalizedEmail },
        data: { password: hashedPassword },
      }),
      prisma.passwordReset.delete({
        where: { id: resetRequest.id },
      }),
    ]);

    return { success: true };
  } catch (error) {
    console.error("Error al restablecer contraseña:", error);
    return { error: "No se pudo restablecer la contraseña" };
  }
}

export async function loginWithGoogle(redirectTo: string = "/") {
  const { signIn } = await import("@/lib/auth");
  await signIn("google", { redirectTo });
}

export async function getGoogleOnboardingData(): Promise<GoogleOnboardingPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(GOOGLE_ONBOARDING_COOKIE)?.value;
  return verifyPayload<GoogleOnboardingPayload>(token);
}

export async function cancelGoogleOnboarding() {
  const cookieStore = await cookies();
  cookieStore.delete(GOOGLE_ONBOARDING_COOKIE);
}

/**
 * Completa el registro de un cliente que llegó mediante Google OAuth,
 * luego de elegir si desea ser Cliente Minorista o Cliente Mayorista (Socio).
 */
export async function completeGoogleOnboarding(rawInput: unknown) {
  const googleData = await getGoogleOnboardingData();
  if (!googleData) {
    return { error: "Tu sesión de registro con Google expiró. Por favor vuelve a intentarlo." };
  }

  const parsed = googleOnboardingSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Verifica los campos ingresados.";
    return { error: firstIssue };
  }

  const data = parsed.data;
  const email = googleData.email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const cookieStore = await cookies();
    cookieStore.delete(GOOGLE_ONBOARDING_COOKIE);
    return { error: "Este correo ya cuenta con un registro previo. Intenta iniciar sesión." };
  }

  const randomPasswordHash = await bcrypt.hash(globalThis.crypto.randomUUID(), 10);
  const firstName = data.firstName.trim();
  const lastName = (data.lastName || "").trim();
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || email;

  if (data.clientType === "MINORISTA") {
    const newUser = await prisma.user.create({
      data: {
        email,
        firstName,
        lastName: lastName || null,
        image: googleData.image || null,
        phone: data.phone?.trim() || null,
        password: randomPasswordHash,
        role: Role.CLIENTE,
        wholesaleStatus: WholesaleStatus.NONE,
        isActive: true,
      },
    });

    const cookieStore = await cookies();
    cookieStore.delete(GOOGLE_ONBOARDING_COOKIE);

    const loginToken = await signPayload<OneTimeLoginPayload>(
      {
        purpose: "google_onboarding_login",
        userId: newUser.id,
        email: newUser.email,
      },
      60 // válido solo 60 segundos
    );

    return {
      success: true,
      clientType: "MINORISTA" as const,
      loginToken,
    };
  }

  // Cliente MAYORISTA (Socio Distribuidor): requiere aprobación del administrador
  await prisma.user.create({
    data: {
      email,
      firstName,
      lastName: lastName || null,
      image: googleData.image || null,
      phone: data.phone.trim(),
      password: randomPasswordHash,
      role: Role.DISTRIBUIDOR,
      wholesaleStatus: WholesaleStatus.PENDING,
      isActive: false,
      wholesaleApplication: {
        create: {
          businessName: data.businessName?.trim() || null,
          document: data.document.trim(),
          phone: data.phone.trim(),
          city: data.city?.trim() || null,
          message: data.message?.trim() || null,
        },
      },
    },
  });

  const cookieStore = await cookies();
  cookieStore.delete(GOOGLE_ONBOARDING_COOKIE);

  let emailSent = true;
  try {
    await sendWholesaleRequestToCompany({
      fullName,
      email,
      phone: data.phone.trim(),
      document: data.document.trim(),
      businessName: data.businessName?.trim() || null,
      city: data.city?.trim() || null,
      message: data.message?.trim() || null,
    });
    await sendWholesaleRequestConfirmation({ fullName, email }).catch((err) => {
      console.warn("No se pudo enviar correo de confirmación al solicitante:", err);
    });
  } catch (err) {
    console.error("Error al enviar correo de solicitud mayorista a la empresa:", err);
    emailSent = false;
  }

  return {
    success: true,
    clientType: "MAYORISTA" as const,
    emailSent,
    companyEmail: getCompanyEmail(),
  };
}

/**
 * Registro público con correo y contraseña únicamente para clientes (Minorista o Mayorista).
 * Nunca permite crear ADMIN ni VENDEDOR.
 */
export async function registerClientWithPassword(rawInput: unknown) {
  const parsed = clientRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Datos inválidos";
    return { error: firstIssue };
  }

  const data = parsed.data;
  const email = data.email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "Este correo ya está registrado" };
  }

  const hashedPassword = await bcrypt.hash(data.password, 10);
  const firstName = data.firstName?.trim() || null;
  const lastName = data.lastName?.trim() || null;
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || email;

  if (data.clientType === "MINORISTA") {
    await prisma.user.create({
      data: {
        email,
        firstName,
        lastName,
        password: hashedPassword,
        role: Role.CLIENTE,
        wholesaleStatus: WholesaleStatus.NONE,
        isActive: true,
      },
    });

    return {
      success: true,
      clientType: "MINORISTA" as const,
    };
  }

  // Mayorista con formulario manual
  await prisma.user.create({
    data: {
      email,
      firstName,
      lastName,
      phone: data.phone.trim(),
      password: hashedPassword,
      role: Role.DISTRIBUIDOR,
      wholesaleStatus: WholesaleStatus.PENDING,
      isActive: false,
      wholesaleApplication: {
        create: {
          businessName: data.businessName?.trim() || null,
          document: data.document.trim(),
          phone: data.phone.trim(),
          city: data.city?.trim() || null,
          message: data.message?.trim() || null,
        },
      },
    },
  });

  let emailSent = true;
  try {
    await sendWholesaleRequestToCompany({
      fullName,
      email,
      phone: data.phone.trim(),
      document: data.document.trim(),
      businessName: data.businessName?.trim() || null,
      city: data.city?.trim() || null,
      message: data.message?.trim() || null,
    });
    await sendWholesaleRequestConfirmation({ fullName, email }).catch((err) => {
      console.warn("No se pudo enviar correo de confirmación al solicitante:", err);
    });
  } catch (err) {
    console.error("Error al enviar correo de solicitud mayorista a la empresa:", err);
    emailSent = false;
  }

  return {
    success: true,
    clientType: "MAYORISTA" as const,
    emailSent,
    companyEmail: getCompanyEmail(),
  };
}
