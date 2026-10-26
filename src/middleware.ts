import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";

/**
 * Role allow-list per top-level route. A request to a listed prefix is
 * rewritten to `/unauthorized` unless the session role is present.
 */
const ACCESS_CONTROL: Record<string, readonly Role[]> = {
  waiter: ["owner", "manager", "waiter", "cashier"],
  kitchen: ["owner", "manager", "kitchen", "cashier"],
  cashier: ["owner", "manager", "cashier"],
  owner: ["owner"],
  manager: ["owner", "manager"],
};

export default withAuth(
  function middleware(req) {
    const userRole = req.nextauth.token?.role;
    const { pathname } = req.nextUrl;

    // Find the path that matches a key in our access control map
    const pathPrefix = Object.keys(ACCESS_CONTROL).find((prefix) =>
      pathname.startsWith(`/${prefix}`)
    );

    // If the path is protected and the user's role is not allowed, redirect
    if (
      pathPrefix &&
      (!userRole || !ACCESS_CONTROL[pathPrefix].includes(userRole))
    ) {
      return NextResponse.rewrite(new URL("/unauthorized", req.url));
    }

    // Allow the request to proceed
    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => Boolean(token?.id && token?.role),
    },
  }
);

export const config = {
  // Protect all these routes
  matcher: [
    "/owner/:path*",
    "/manager/:path*",
    "/waiter/:path*",
    "/kitchen/:path*",
    "/cashier/:path*",
  ],
};
