import NextAuth, { CredentialsSignin } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { Role, WholesaleStatus } from "@prisma/client";
import {
  GOOGLE_ONBOARDING_COOKIE,
  OneTimeLoginPayload,
  signPayload,
  verifyPayload,
} from "@/lib/signed-token";

class AuthStatusError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
        onboardingToken: { label: "Token", type: "text" },
      },
      async authorize(credentials) {
        // Flujo interno de un solo uso tras completar registro Minorista con Google
        if (credentials?.onboardingToken && typeof credentials.onboardingToken === "string") {
          const payload = await verifyPayload<OneTimeLoginPayload>(credentials.onboardingToken);
          if (!payload || payload.purpose !== "google_onboarding_login") {
            return null;
          }

          const user = await prisma.user.findUnique({ where: { id: payload.userId } });
          if (
            !user ||
            user.email !== payload.email ||
            user.role !== Role.CLIENTE ||
            !user.isActive
          ) {
            return null;
          }

          return user;
        }

        // Flujo normal con correo + contraseña (obligatorio para ADMIN y VENDEDOR)
        if (!credentials?.email || !credentials?.password) return null;
        const email = (credentials.email as string).trim().toLowerCase();
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.password) return null;

        const isValid = await bcrypt.compare(credentials.password as string, user.password);
        if (!isValid) return null;

        if (user.wholesaleStatus === WholesaleStatus.PENDING) {
          throw new AuthStatusError("wholesale_pending");
        }
        if (user.wholesaleStatus === WholesaleStatus.REJECTED) {
          throw new AuthStatusError("wholesale_rejected");
        }
        if (!user.isActive) {
          throw new AuthStatusError("inactive_user");
        }

        return user;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        const email = (user.email || "").trim().toLowerCase();
        if (!email) return "/login?error=AccessDenied";

        const existingUser = await prisma.user.findUnique({
          where: { email },
        });

        if (!existingUser) {
          // Usuario nuevo: NO crear todavía; guardar datos de Google en cookie firmada y pedir elegir Minorista/Mayorista
          const names = (user.name || "").trim().split(/\s+/).filter(Boolean);
          const firstName = names[0] || "";
          const lastName = names.slice(1).join(" ") || "";

          const token = await signPayload(
            {
              email,
              firstName,
              lastName,
              image: user.image || null,
            },
            900 // 15 minutos
          );

          const cookieStore = await cookies();
          cookieStore.set(GOOGLE_ONBOARDING_COOKIE, token, {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            maxAge: 900,
            secure: process.env.NODE_ENV === "production",
          });

          return "/registro/completar";
        }

        // Regla estricta: ADMIN y VENDEDOR NUNCA pueden ingresar solo con Google
        if (existingUser.role === Role.ADMIN || existingUser.role === Role.VENDEDOR) {
          return "/login?error=password_required";
        }

        // Validar estado de solicitud mayorista y estado activo
        if (existingUser.wholesaleStatus === WholesaleStatus.PENDING) {
          return "/login?error=wholesale_pending";
        }
        if (existingUser.wholesaleStatus === WholesaleStatus.REJECTED) {
          return "/login?error=wholesale_rejected";
        }
        if (!existingUser.isActive) {
          return "/login?error=inactive_user";
        }

        user.id = existingUser.id;
        (user as any).role = existingUser.role;
        (user as any).firstName = existingUser.firstName;
        (user as any).lastName = existingUser.lastName;
        (user as any).wholesaleStatus = existingUser.wholesaleStatus;
      }

      if (account?.provider === "credentials") {
        const u = user as any;
        if (u?.wholesaleStatus === WholesaleStatus.PENDING) {
          return "/login?error=wholesale_pending";
        }
        if (u?.wholesaleStatus === WholesaleStatus.REJECTED) {
          return "/login?error=wholesale_rejected";
        }
        if (u && "isActive" in u && !u.isActive) {
          return "/login?error=inactive_user";
        }
      }

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        const u = user as any;
        token.id = u.id;
        token.role = u.role;
        token.firstName = u.firstName;
        token.lastName = u.lastName;
        token.email = u.email;
        token.wholesaleStatus = u.wholesaleStatus ?? WholesaleStatus.NONE;
      }
      if (trigger === "update" && session?.user) {
        if (session.user.firstName !== undefined) token.firstName = session.user.firstName;
        if (session.user.lastName !== undefined) token.lastName = session.user.lastName;
        if (session.user.email) token.email = session.user.email;
        if (session.user.role) token.role = session.user.role;
        if (session.user.wholesaleStatus) token.wholesaleStatus = session.user.wholesaleStatus;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.firstName = token.firstName as string;
        session.user.lastName = token.lastName as string;
        session.user.email = token.email as string;
        session.user.wholesaleStatus = (token.wholesaleStatus as WholesaleStatus) ?? WholesaleStatus.NONE;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: { strategy: "jwt" },
});
