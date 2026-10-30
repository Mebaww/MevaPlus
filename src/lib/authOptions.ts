import type { AuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import prisma from "./prisma";
import { rateLimit } from "@/lib/rate-limit";
import { DEMO_MODE } from "@/lib/demo";

/**
 * A valid bcrypt hash used to equalize response time when the email does not
 * exist, so login timing cannot be used to enumerate accounts.
 */
const DUMMY_PASSWORD_HASH =
  "$2b$10$BWFboM/0EnuMtVns7KGJ3ebgOxRvChIdf7KyTUZAneG0jNbaxjKA.";

type HeaderLike = {
  get?: (name: string) => string | null;
  [key: string]: unknown;
};

function getRequestIp(request: { headers?: unknown } | undefined): string {
  const headers = request?.headers as HeaderLike | undefined;
  if (!headers) return "unknown";

  const read = (name: string): string | undefined => {
    if (typeof headers.get === "function") {
      return headers.get(name) ?? undefined;
    }
    const value = headers[name];
    return typeof value === "string" ? value : undefined;
  };

  const realIp = read("x-real-ip");
  if (realIp) return realIp.trim();

  const forwarded = read("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    return parts[parts.length - 1] || "unknown";
  }

  return "unknown";
}

export const authOptions: AuthOptions = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required");
        }

        const email = String(credentials.email).trim().toLowerCase();
        const ip = getRequestIp(request);

        // Two independent buckets: per-IP blunts credential stuffing across
        // accounts, per-email limits targeted guessing. The shared demo account
        // is expected to be signed into by many visitors, so the demo build
        // raises those ceilings instead of locking clients out mid-walkthrough.
        const demoLogin = DEMO_MODE;
        const ipLimit = rateLimit(`login:ip:${ip}`, {
          windowMs: 15 * 60 * 1000,
          max: demoLogin ? 1000 : 30,
        });
        const emailLimit = rateLimit(`login:email:${email}`, {
          windowMs: 15 * 60 * 1000,
          max: demoLogin ? 1000 : 10,
        });

        if (!ipLimit.allowed || !emailLimit.allowed) {
          throw new Error("Too many login attempts. Please try again later.");
        }

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            restaurant: {
              select: {
                name: true,
                logo: true,
              },
            },
          },
        });

        const hash = user?.password || DUMMY_PASSWORD_HASH;
        const valid = await bcrypt.compare(String(credentials.password), hash);

        // Always run the comparison before revealing anything about the account.
        if (!user || !valid) {
          throw new Error("Invalid email or password");
        }

        if (user.isDeleted) {
          throw new Error(
            "This account has been deactivated. Please contact your manager."
          );
        }

        // Return user data without password. next-auth types `User.id` as a
        // string, while the database uses numeric ids, so convert here and
        // convert back when the JWT is written.
        return {
          id: String(user.id),
          name: user.name,
          email: user.email,
          role: user.role,
          restaurantId: user.restaurantId,
          restaurantName: user.restaurant?.name || null,
          logo: user.restaurant?.logo || null,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],

  // Essential for mobile compatibility
  secret: process.env.NEXTAUTH_SECRET,

  pages: {
    signIn: "/",
    error: "/auth/error",
  },

  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
    updateAge: 30 * 60,
  },

  jwt: {
    maxAge: 8 * 60 * 60,
  },

  callbacks: {
    async jwt({ token, user, trigger }) {
      // Initial sign in
      if (user) {
        token.id = Number(user.id);
        token.name = user.name;
        token.email = user.email;
        token.role = user.role;
        token.restaurantId = user.restaurantId;
        token.restaurantName = user.restaurantName;
        token.logo = user.logo;
        token.sessionVersion = user.sessionVersion;
        token.lastValidated = Date.now();
      }

      // Revalidate active sessions at most once per minute so password changes,
      // deactivation, and role changes invalidate existing tokens.
      if (
        !user &&
        token.id &&
        (!token.lastValidated || Date.now() - token.lastValidated > 60_000)
      ) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id },
            include: {
              restaurant: { select: { name: true, logo: true } },
            },
          });

          if (
            !dbUser ||
            dbUser.isDeleted ||
            dbUser.sessionVersion !== token.sessionVersion
          ) {
            return {};
          }

          token.name = dbUser.name;
          token.email = dbUser.email;
          token.role = dbUser.role;
          token.restaurantId = dbUser.restaurantId;
          token.restaurantName = dbUser.restaurant?.name || null;
          token.logo = dbUser.restaurant?.logo || null;
          token.sessionVersion = dbUser.sessionVersion;
          token.lastValidated = Date.now();
        } catch (error) {
          console.error("Error validating session:", error);
          return {};
        }
      }

      // Refresh user data from database on update
      if (trigger === "update" && token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id },
            include: {
              restaurant: {
                select: {
                  name: true,
                  logo: true,
                },
              },
            },
          });

          if (dbUser && !dbUser.isDeleted) {
            token.id = dbUser.id;
            token.name = dbUser.name;
            token.email = dbUser.email;
            token.role = dbUser.role;
            token.restaurantId = dbUser.restaurantId;
            token.restaurantName = dbUser.restaurant?.name || null;
            token.logo = dbUser.restaurant?.logo || null;
            token.sessionVersion = dbUser.sessionVersion;
            token.lastValidated = Date.now();
          } else {
            // User not found or deactivated
            return {};
          }
        } catch (error) {
          console.error("Error revalidating user:", error);
          return {};
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (token.id && token.role) {
        session.user = {
          id: String(token.id),
          name: token.name,
          email: token.email,
          role: token.role,
          restaurantId: token.restaurantId ?? null,
          restaurantName: token.restaurantName,
          logo: token.logo,
          sessionVersion: token.sessionVersion,
        };
      }
      return session;
    },
  },
};
