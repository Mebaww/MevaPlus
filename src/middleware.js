import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const { pathname } = req.nextUrl;
    const userRole = token?.role;
    
    const accessControl = {
      waiter: ["owner", "manager", "waiter", "cashier"],
      kitchen: ["owner", "manager", "kitchen", "cashier"],
      cashier: ["owner", "manager", "cashier"],
      owner: ["owner"],
      manager: ["owner", "manager"],
      platform: ["platform"],
    };

    // Find the path that matches a key in our accessControl map
    const pathPrefix = Object.keys(accessControl).find((prefix) =>
      pathname.startsWith(`/${prefix}`)
    );

    // If the path is protected and the user's role is not allowed, redirect
    if (pathPrefix && !accessControl[pathPrefix].includes(userRole)) {
      console.log(`Access Denied: ${userRole} trying to access ${pathname}`);
      return NextResponse.rewrite(new URL("/unauthorized", req.url));
    }
    
    // Allow the request to proceed
    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  // Protect all these routes
  matcher: ["/owner/:path*", "/manager/:path*", "/platform/:path*", "/waiter/:path*", "/kitchen/:path*", "/cashier/:path*"],
};