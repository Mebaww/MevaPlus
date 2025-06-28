import Credentials from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcrypt";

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

        if (!user) return null;

        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          businessId: user.businessId,
          businessName: user.business.business_name, // ✅ pass business name
          logo: user.business.logo,                 // ✅ pass logo
        };
      },
    }),
  ],
  pages: {
    signIn: "",
    error: "",
  },
  session: {
    strategy: "jwt",
  },
  
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
        token.role = user.role;
        token.businessId = user.businessId;
        token.businessName = user.businessName; // ✅ include in JWT
        token.logo = user.logo;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.role = token.role;
        session.user.businessId = token.businessId;
        session.user.businessName = token.businessName; // ✅ add to session
        session.user.logo = token.logo;
      }
      return session;
    },
  },
};
