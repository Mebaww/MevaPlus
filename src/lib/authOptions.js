import Credentials from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcrypt";
import fs from "fs";
import path from "path";  
export const authOptions = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials) {
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          select: {
            id: true,
            name: true,
            email: true,
            password: true,
            role: true,
            businessId: true,
            business: {
              select: {
                business_name: true,
                logo: true,
              },
            },
          },
        });

        if (!user) {
          throw new Error("No user found with this email.");
        }

        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) {
          throw new Error("Incorrect password.");
        }

        // Return the minimal necessary user data for the JWT
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          businessId: user.businessId,
          businessName: user.business?.business_name || null, // Handle cases where business might be null
          logo: user.business?.logo || null,
        };
      },
    }),
  ],
  pages: {
    signIn: "/",
    error: "",
  },
  session: {
    strategy: "jwt",
    // You might want to increase this for better security,
    // but balance it with user experience.
    // If set too low, users will be logged out frequently.
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // 'user' is only present on the first sign-in
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
        token.role = user.role;
        token.businessId = user.businessId;
        token.businessName = user.businessName;
        token.logo = user.logo;
      }

      // Revalidate user data from the database on subsequent requests
      // when the session is refreshed (e.g., on a page reload or certain API calls)
      // This is crucial for detecting database resets or changes to user data.
      if (trigger === "update" || !token.id) { // Also revalidate if token doesn't have an ID (e.g., initial load after a refresh)
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              businessId: true,
              business: {
                select: {
                  business_name: true,
                  logo: true,
                },
              },
            },
          });

          if (dbUser) {
            token.id = dbUser.id;
            token.name = dbUser.name;
            token.email = dbUser.email;
            token.role = dbUser.role;
            token.businessId = dbUser.businessId;
            token.businessName = dbUser.business?.business_name || null;
            token.logo = dbUser.business?.logo || null;
          } else {
            // If user not found in DB, invalidate the token.
            // This effectively logs the user out.
            return {}; // Return an empty object to clear the token
          }
        } catch (error) {
          console.error("Error revalidating user in JWT callback:", error);
          // In case of a database error, consider invalidating the token for security
          return {};
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.id) { // Only populate session if token has an ID (i.e., user is found)
        session.user.id = token.id;
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.role = token.role;
        session.user.businessId = token.businessId;
        session.user.businessName = token.businessName;
        session.user.logo = token.logo;
      } else {
        // If token doesn't have an ID, it means the user was not found in DB
        // or there was an error during revalidation, so clear the session.
        session.user = null; // Or return null for the entire session
      }
      return session;
    },
  },
};