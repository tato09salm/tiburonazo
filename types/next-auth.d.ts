import { Role, WholesaleStatus } from "@prisma/client";
import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      firstName?: string | null;
      lastName?: string | null;
      email?: string | null;
      image?: string | null;
      role: Role;
      wholesaleStatus?: WholesaleStatus;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    firstName?: string | null;
    lastName?: string | null;
    wholesaleStatus?: WholesaleStatus;
  }
}
