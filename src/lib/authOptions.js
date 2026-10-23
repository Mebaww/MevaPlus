import Credentials from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcrypt";
import { rateLimit } from "@/lib/rate-limit";


export const authOptions = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required");
        }

        const email = String(credentials.email).trim().toLowerCase();
        const limit = rateLimit(`login:${email}`, {
          windowMs: 15 * 60 * 1000,
          max: 10,
        });
        if (!limit.allowed) {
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

        if (!user) {
          throw new Error("Invalid credentials");
        }

        if (user.isDeleted) {
          throw new Error("Account has been deactivated. Please contact your manager.");
        }

        if (!user.password) {
          throw new Error("Account not set up with password login");
        }

        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) {
          throw new Error("Invalid credentials");
        }

        // Return user data without password
        return {
          id: user.id,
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
    async jwt({ token, user, trigger, session }) {
      // Initial sign in
      if (user) {
        token.id = user.id;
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
      if (token.id) {
        session.user = {
          id: token.id,
          name: token.name,
          email: token.email,
          role: token.role,
          restaurantId: token.restaurantId,
          restaurantName: token.restaurantName,
          logo: token.logo,
          sessionVersion: token.sessionVersion,
        };
      } else {
        session.user = null;
      }
      return session;
    },
  },
};