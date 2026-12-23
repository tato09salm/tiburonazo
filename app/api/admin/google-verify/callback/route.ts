import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { ADMIN_GOOGLE_VERIFY_STATE_COOKIE, verifyPayload } from "@/lib/signed-token";

interface VerifyState {
  nonce: string;
  adminId: string;
}

function renderResultHtml(scriptPayload: Record<string, unknown>, message: string) {
  const serialized = JSON.stringify(scriptPayload).replace(/</g, "\\u003c");
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="es">
  <head><meta charset="utf-8" /><title>Verificación Google</title></head>
  <body style="font-family:sans-serif;padding:24px;text-align:center;color:#334155;">
    <p>${message}</p>
    <script>
      try {
        if (window.opener) {
          window.opener.postMessage(${serialized}, window.location.origin);
        }
      } finally {
        window.close();
      }
    </script>
  </body>
</html>`,
    {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const savedState = cookieStore.get(ADMIN_GOOGLE_VERIFY_STATE_COOKIE)?.value;
  cookieStore.delete({
    name: ADMIN_GOOGLE_VERIFY_STATE_COOKIE,
    path: "/api/admin/google-verify",
  });

  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return renderResultHtml(
      { type: "TIB_ADMIN_GOOGLE_ERROR", error: "Sesión de administrador requerida." },
      "Sesión no autorizada."
    );
  }

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    return renderResultHtml(
      { type: "TIB_ADMIN_GOOGLE_ERROR", error: "Se canceló la verificación con Google." },
      "Verificación cancelada."
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  if (!code || !state || !savedState || state !== savedState) {
    return renderResultHtml(
      { type: "TIB_ADMIN_GOOGLE_ERROR", error: "Estado de verificación inválido o expirado." },
      "Estado inválido."
    );
  }

  const verifiedState = await verifyPayload<VerifyState>(state);
  if (!verifiedState || verifiedState.adminId !== session.user.id) {
    return renderResultHtml(
      { type: "TIB_ADMIN_GOOGLE_ERROR", error: "La solicitud de verificación expiró. Intenta nuevamente." },
      "Solicitud expirada."
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return renderResultHtml(
      { type: "TIB_ADMIN_GOOGLE_ERROR", error: "Google OAuth no está configurado." },
      "Configuración faltante."
    );
  }

  try {
    const redirectUri = `${request.nextUrl.origin}/api/admin/google-verify/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return renderResultHtml(
        { type: "TIB_ADMIN_GOOGLE_ERROR", error: "No se pudo validar el código de Google." },
        "Error al validar con Google."
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      return renderResultHtml(
        { type: "TIB_ADMIN_GOOGLE_ERROR", error: "Google no devolvió un token válido." },
        "Token inválido."
      );
    }

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    // Revocamos el access_token inmediatamente para NO mantener ninguna sesión OAuth activa
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(accessToken)}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }).catch(() => {});

    if (!profileRes.ok) {
      return renderResultHtml(
        { type: "TIB_ADMIN_GOOGLE_ERROR", error: "No se pudieron obtener los datos de Google." },
        "Error al obtener perfil."
      );
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      given_name?: string;
      family_name?: string;
      name?: string;
      picture?: string;
    };

    if (!profile.email) {
      return renderResultHtml(
        { type: "TIB_ADMIN_GOOGLE_ERROR", error: "La cuenta de Google no devolvió un correo electrónico." },
        "Correo no disponible."
      );
    }

    const fallbackNames = (profile.name || "").trim().split(/\s+/).filter(Boolean);
    const firstName = profile.given_name || fallbackNames[0] || "";
    const lastName = profile.family_name || fallbackNames.slice(1).join(" ") || "";

    return renderResultHtml(
      {
        type: "TIB_ADMIN_GOOGLE_VERIFIED",
        payload: {
          email: profile.email.trim().toLowerCase(),
          firstName,
          lastName,
          image: profile.picture || null,
        },
      },
      "¡Cuenta de Google verificada! Cerrando ventana..."
    );
  } catch (err) {
    console.error("Error en callback de verificación Google para admin:", err);
    return renderResultHtml(
      { type: "TIB_ADMIN_GOOGLE_ERROR", error: "Ocurrió un error inesperado al verificar con Google." },
      "Error inesperado."
    );
  }
}
