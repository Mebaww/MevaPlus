import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";


// For testing purposes the waiter have access to the cashier, and kitchen
export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const { pathname } = req.nextUrl;
    const userRole = token?.role;

    // Define authorized roles for the dashboard and other routes.
    const authorizedRoles = ["owner", "manager", "waiter", "kitchen", "cashier"];

    // Check if the user's role is in the authorized list for general routes
    if (pathname.startsWith("/waiter") && !authorizedRoles.includes(userRole)) {
      return NextResponse.rewrite(new URL("/unauthorized", req.url));
    }
    if(pathname.startsWith("/cashier") && (userRole !== "cashier" && userRole !== "owner" && userRole !== "manager")){
      return NextResponse.rewrite(new URL("/unauthorized", req.url));
    }
    // Check if the user is an owner or manager for specific routes
    if ((pathname.startsWith("/owner") || pathname.startsWith("/manager")) && (userRole !== "owner" && userRole !== "manager")) {
      return NextResponse.rewrite(new URL("/unauthorized", req.url));
    }

    // Exclude the 'platform' route from all roles except 'platform'
    if (pathname.startsWith("/platform") && userRole !== "platform") {
      return NextResponse.rewrite(new URL("/unauthorized", req.url));
    }
    

  },
  {
    callbacks: {
      authorized: ({ token }) => {
        return !!token;
      },
    },
  }
);


export const config = {
  matcher: ["/owner/:path*", "/manager/:path*", "/platform/:path*", "/waiter/:path*"],
};