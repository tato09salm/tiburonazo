import { z } from "zod";

export const userSchema = z.object({
  firstName: z.string().min(2, "El nombre debe tener al menos 2 caracteres").optional().or(z.literal("")),
  lastName: z.string().min(2, "El apellido debe tener al menos 2 caracteres").optional().or(z.literal("")),
  email: z.string().email("Email inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
  role: z.enum(["ADMIN", "VENDEDOR", "CLIENTE", "DISTRIBUIDOR"]),
});

export type UserFormData = z.infer<typeof userSchema>;

export const updateUserSchema = z.object({
  firstName: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").optional().or(z.literal("")),
  lastName: z.string().trim().min(2, "El apellido debe tener al menos 2 caracteres").optional().or(z.literal("")),
  email: z.string().trim().email("Email inválido"),
  phone: z.string().trim().max(25, "Teléfono demasiado largo").optional().or(z.literal("")),
  role: z.enum(["ADMIN", "VENDEDOR", "CLIENTE", "DISTRIBUIDOR"]),
  password: z
    .string()
    .refine((val) => val === "" || val.length >= 8, {
      message: "La nueva contraseña debe tener al menos 8 caracteres",
    })
    .optional()
    .or(z.literal("")),
});

export type UpdateUserFormData = z.infer<typeof updateUserSchema>;

const minoristaOnboardingSchema = z.object({
  clientType: z.literal("MINORISTA"),
  firstName: z.string().trim().min(2, "Ingresa tu nombre (mínimo 2 caracteres)"),
  lastName: z.string().trim().optional().or(z.literal("")),
  phone: z.string().trim().optional().or(z.literal("")),
});

const mayoristaOnboardingSchema = z.object({
  clientType: z.literal("MAYORISTA"),
  firstName: z.string().trim().min(2, "Ingresa tu nombre (mínimo 2 caracteres)"),
  lastName: z.string().trim().optional().or(z.literal("")),
  document: z
    .string()
    .trim()
    .min(8, "Ingresa un DNI (8 dígitos) o RUC (11 dígitos) válido")
    .max(20, "Documento demasiado largo"),
  phone: z
    .string()
    .trim()
    .min(7, "Ingresa un teléfono o WhatsApp válido")
    .max(20, "Teléfono demasiado largo"),
  businessName: z.string().trim().max(120).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  message: z.string().trim().max(600).optional().or(z.literal("")),
  acceptTerms: z.literal(true, {
    error: "Debes aceptar las condiciones de solicitud para socio mayorista",
  }),
});

export const googleOnboardingSchema = z.discriminatedUnion("clientType", [
  minoristaOnboardingSchema,
  mayoristaOnboardingSchema,
]);

export type GoogleOnboardingFormData = z.infer<typeof googleOnboardingSchema>;

const minoristaManualSchema = z.object({
  clientType: z.literal("MINORISTA"),
  firstName: z.string().trim().min(2, "Ingresa tu nombre").optional().or(z.literal("")),
  lastName: z.string().trim().optional().or(z.literal("")),
  email: z.string().email("Correo electrónico inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
});

const mayoristaManualSchema = z.object({
  clientType: z.literal("MAYORISTA"),
  firstName: z.string().trim().min(2, "Ingresa tu nombre (mínimo 2 caracteres)"),
  lastName: z.string().trim().optional().or(z.literal("")),
  email: z.string().email("Correo electrónico inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
  document: z
    .string()
    .trim()
    .min(8, "Ingresa un DNI o RUC válido")
    .max(20),
  phone: z
    .string()
    .trim()
    .min(7, "Ingresa un teléfono o WhatsApp válido")
    .max(20),
  businessName: z.string().trim().max(120).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  message: z.string().trim().max(600).optional().or(z.literal("")),
  acceptTerms: z.literal(true, {
    error: "Debes aceptar las condiciones de solicitud para socio mayorista",
  }),
});

export const clientRegistrationSchema = z.discriminatedUnion("clientType", [
  minoristaManualSchema,
  mayoristaManualSchema,
]);
