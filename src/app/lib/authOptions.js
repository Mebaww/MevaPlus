import Credentials from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcrypt"



export const authOptions = {
    providers: [
        Credentials({
            name: "credentials",
            credentials: {
                email: {},
                password: {}
            },
            async authorize(credentials) {
                const user = await prisma.user.findUnique({
                    where: {email: credentials.email}

                }) 
                if(!user) return null
                const valid = await bcrypt.compare(credentials.password, user.password);
                if(!valid) return null;

                return {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role

                }
            }
        })
    ],
    pages: {
        signIn: "",
        error: ""
    },
    session: {
        strategy: "jwt"
    },
    callbacks: {
     async jwt({token, user}) {
        if(user){
            token.id = user.id,
            token.role = user.role
        }
        return token;
     },
     async session({session, token}) {
        session.user.id = token.id
        session.user.role = token.role
        return session
     }
    }
}