import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

const VENDOR_ALLOWED_ADMIN_PREFIXES = [
  "/admin/dashboard",
  "/admin/inventory",
  "/admin/sales",
  "/admin/orders",
];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;
  const role = (session?.user as { role?: string })?.role;

  // Protect /admin routes
  if (pathname.startsWith("/admin")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login?redirect=" + pathname, req.url));
    }
    if (role !== "ADMIN" && role !== "VENDEDOR") {
      return NextResponse.redirect(new URL("/", req.url));
    }
    if (role === "VENDEDOR" && pathname !== "/admin") {
      const allowed = VENDOR_ALLOWED_ADMIN_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );
      if (!allowed) {
        return NextResponse.redirect(new URL("/admin/dashboard", req.url));
      }
    }
  }

  // Protect checkout/account/order tracking
  if (
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/cuenta") ||
    pathname.startsWith("/pedido")
  ) {
    if (!session) {
      return NextResponse.redirect(new URL("/login?redirect=" + pathname, req.url));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/checkout/:path*", "/cuenta/:path*", "/pedido/:path*"],
};
