import Credentials from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcrypt";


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

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: {
            tenant: {
              select: {
                tenant_name: true,
                logo: true,
              },
            },
          },
        });

        if (!user) {
          // Use generic error message to prevent email enumeration
          throw new Error("Invalid credentials");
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
          tenantId: user.tenantId,
          tenantName: user.tenant?.tenant_name || null,
          logo: user.tenant?.logo || null,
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
    maxAge: 30 * 24 * 60 * 60, // 30 days
    // For mobile apps, consider using database sessions instead of JWT
    // updateAge: 24 * 60 * 60, // Update session every 24 hours
  },
  
  // For mobile app compatibility
  jwt: {
    // You might want to increase this for mobile apps
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // Initial sign in
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.tenantName = user.tenantName;
        token.logo = user.logo;
      }

      // Refresh user data from database on update
      if (trigger === "update" && token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id },
            include: {
              tenant: {
                select: {
                  tenant_name: true,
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
            token.tenantId = dbUser.tenantId;
            token.tenantName = dbUser.tenant?.tenant_name || null;
            token.logo = dbUser.tenant?.logo || null;
          } else {
            // User not found in database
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
          tenantId: token.tenantId,
          tenantName: token.tenantName,
          logo: token.logo,
        };
      } else {
        session.user = null;
      }
      return session;
    },
  },
};