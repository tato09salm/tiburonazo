import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

interface NormalizedDocumentResult {
  document: string;
  type: "DNI" | "RUC";
  firstName: string;
  lastName: string;
  businessName: string;
  address: string;
}

function normalizeTitleCase(value?: string | null): string {
  if (!value) return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/(^|\s)\S/g, (l) => l.toUpperCase());
}

async function queryDecolecta(
  numero: string,
  type: "DNI" | "RUC",
  token: string
): Promise<NormalizedDocumentResult | null> {
  const url =
    type === "DNI"
      ? `https://api.decolecta.com/v1/reniec/dni?numero=${numero}`
      : `https://api.decolecta.com/v1/sunat/ruc?numero=${numero}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) return null;
  const data = await res.json();

  if (type === "DNI") {
    const firstName = normalizeTitleCase(
      data.first_name || data.nombres || data.nombre || ""
    );
    const apPat = data.first_last_name || data.apellidoPaterno || data.apellido_paterno || "";
    const apMat = data.second_last_name || data.apellidoMaterno || data.apellido_materno || "";
    const lastName = normalizeTitleCase([apPat, apMat].filter(Boolean).join(" "));

    if (!firstName && !lastName) return null;
    return {
      document: numero,
      type: "DNI",
      firstName,
      lastName,
      businessName: "",
      address: "",
    };
  }

  const businessName = (
    data.razon_social ||
    data.razonSocial ||
    data.nombre ||
    ""
  ).trim();
  const address = (data.direccion || data.direccion_completa || "").trim();

  if (!businessName) return null;

  // Para RUC 10 (persona natural), intenta separar nombres/apellidos de la razón social si aplica
  return {
    document: numero,
    type: "RUC",
    firstName: businessName,
    lastName: "",
    businessName,
    address,
  };
}

async function queryApisPeru(
  numero: string,
  type: "DNI" | "RUC",
  token: string
): Promise<NormalizedDocumentResult | null> {
  const endpoint = type === "DNI" ? "dni" : "ruc";
  const url = `https://dniruc.apisperu.com/api/v1/${endpoint}/${numero}?token=${encodeURIComponent(token)}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) return null;
  const data = await res.json();
  if (data.success === false) return null;

  if (type === "DNI") {
    const firstName = normalizeTitleCase(data.nombres || "");
    const lastName = normalizeTitleCase(
      [data.apellidoPaterno, data.apellidoMaterno].filter(Boolean).join(" ")
    );
    if (!firstName && !lastName) return null;
    return {
      document: numero,
      type: "DNI",
      firstName,
      lastName,
      businessName: "",
      address: "",
    };
  }

  const businessName = (data.razonSocial || "").trim();
  const address = (data.direccion || "").trim();
  if (!businessName) return null;

  return {
    document: numero,
    type: "RUC",
    firstName: businessName,
    lastName: "",
    businessName,
    address,
  };
}

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("numero") || "";
  const numero = raw.replace(/\D/g, "");

  if (!/^(?:\d{8}|\d{11})$/.test(numero)) {
    return NextResponse.json(
      { found: false, error: "Ingresa un DNI (8 dígitos) o RUC (11 dígitos) válido." },
      { status: 400 }
    );
  }

  const type: "DNI" | "RUC" = numero.length === 8 ? "DNI" : "RUC";

  // 1. Buscar primero en caché local de PostgreSQL (ahorra cuota mensual gratuita)
  try {
    const cached = await prisma.documentLookupCache.findUnique({
      where: { document: numero },
    });

    if (cached) {
      return NextResponse.json({
        found: true,
        cached: true,
        type: cached.type as "DNI" | "RUC",
        document: cached.document,
        firstName: cached.firstName || "",
        lastName: cached.lastName || "",
        businessName: cached.businessName || "",
        address: cached.address || "",
      });
    }
  } catch (err) {
    console.warn("[document-lookup] Cache read warning:", err);
  }

  // 2. Respaldo gratuito local: si el usuario autenticado ya usó ese documento en su perfil o en un pedido previo
  try {
    const session = await auth();
    if (session?.user?.id) {
      const prevOrder = await prisma.order.findFirst({
        where: { userId: session.user.id, document: numero },
        orderBy: { createdAt: "desc" },
        select: { firstName: true, lastName: true, address: true },
      });

      if (prevOrder && (prevOrder.firstName || prevOrder.lastName)) {
        return NextResponse.json({
          found: true,
          cached: true,
          type,
          document: numero,
          firstName: prevOrder.firstName || "",
          lastName: prevOrder.lastName || "",
          businessName: type === "RUC" ? prevOrder.firstName || "" : "",
          address: type === "RUC" ? prevOrder.address || "" : "",
        });
      }
    }
  } catch (err) {
    console.warn("[document-lookup] Local history lookup warning:", err);
  }

  // 3. Consultar API externa gratuita configurada (Decolecta o APIsPERU)
  const token = (process.env.DOCUMENT_API_TOKEN || "").trim();
  const provider = (process.env.DOCUMENT_API_PROVIDER || "decolecta")
    .trim()
    .toLowerCase();

  if (!token) {
    return NextResponse.json({
      found: false,
      configured: false,
      message:
        "Consulta automática externa pendiente de configurar token; puedes completar tus datos manualmente.",
    });
  }

  try {
    let result: NormalizedDocumentResult | null = null;

    if (provider === "apisperu") {
      result = await queryApisPeru(numero, type, token);
    } else {
      result = await queryDecolecta(numero, type, token);
    }

    if (!result) {
      return NextResponse.json({
        found: false,
        configured: true,
        message: `No se encontraron datos para el ${type} ingresado. Puedes llenarlos manualmente.`,
      });
    }

    // Guardar en caché para futuras consultas sin consumir cuota
    await prisma.documentLookupCache
      .upsert({
        where: { document: result.document },
        update: {
          type: result.type,
          firstName: result.firstName || null,
          lastName: result.lastName || null,
          businessName: result.businessName || null,
          address: result.address || null,
        },
        create: {
          document: result.document,
          type: result.type,
          firstName: result.firstName || null,
          lastName: result.lastName || null,
          businessName: result.businessName || null,
          address: result.address || null,
        },
      })
      .catch((err) => console.warn("[document-lookup] Cache write warning:", err));

    return NextResponse.json({
      found: true,
      cached: false,
      ...result,
    });
  } catch (err) {
    console.error("[document-lookup] External API error:", err);
    return NextResponse.json({
      found: false,
      configured: true,
      message: "No se pudo consultar en este momento. Puedes ingresar tus datos manualmente.",
    });
  }
}
