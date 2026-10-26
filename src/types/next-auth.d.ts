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
    /**
     * Numeric database id. `next-auth`'s own `User.id` is a string, so the id
     * is converted on sign-in and back to a string when the session is built.
     */
    id?: number;
    role?: Role;
    restaurantId?: number | null;
    restaurantName?: string | null;
    logo?: string | null;
    sessionVersion?: number;
    lastValidated?: number;
  }
}
