import type { DefaultSession, DefaultUser } from "next-auth";
import type { JWT as DefaultJWT } from "next-auth/jwt";
import type { Role } from "@prisma/client";

type SessionUser = DefaultUser & {
  id: string;
  role: Role;
  restaurantId: number | null;
  restaurantName?: string | null;
  logo?: string | null;
  sessionVersion?: number;
};

declare module "next-auth" {
  interface Session {
    user: SessionUser & DefaultSession["user"];
  }

  interface User extends SessionUser {}
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id?: string;
    role?: Role;
    restaurantId?: number | null;
    restaurantName?: string | null;
    logo?: string | null;
    sessionVersion?: number;
    lastValidated?: number;
  }
}
