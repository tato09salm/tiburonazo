import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { ADMIN_GOOGLE_VERIFY_STATE_COOKIE, signPayload } from "@/lib/signed-token";

function errorPopupHtml(message: string) {
  const safeMsg = JSON.stringify(message);
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="es">
  <head><meta charset="utf-8" /><title>Verificación Google</title></head>
  <body style="font-family:sans-serif;padding:24px;text-align:center;color:#334155;">
    <p>${message}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: "TIB_ADMIN_GOOGLE_ERROR", error: ${safeMsg} }, window.location.origin);
      }
      setTimeout(() => window.close(), 1500);
    </script>
  </body>
</html>`,
    {
      status: 400,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }
  );
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return errorPopupHtml("Solo un administrador puede verificar correos de vendedores.");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return errorPopupHtml("Google OAuth no está configurado en el servidor (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).");
  }

  const origin = request.nextUrl.origin;
  const redirectUri = `${origin}/api/admin/google-verify/callback`;

  const stateToken = await signPayload(
    {
      nonce: globalThis.crypto.randomUUID(),
      adminId: session.user.id,
    },
    300 // 5 minutos
  );

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_GOOGLE_VERIFY_STATE_COOKIE, stateToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/admin/google-verify",
    maxAge: 300,
    secure: process.env.NODE_ENV === "production",
  });

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("prompt", "select_account");
  googleUrl.searchParams.set("max_age", "0");
  googleUrl.searchParams.set("access_type", "online");
  googleUrl.searchParams.set("state", stateToken);

  return NextResponse.redirect(googleUrl.toString());
}
