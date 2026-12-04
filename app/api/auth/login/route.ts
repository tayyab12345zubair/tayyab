// app/api/auth/login/route.ts
import dns from "dns";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/session";
import {
  authenticateUser,
  fetchCompanyList,
  type CompanyRelation,
} from "@/services/apiService";

dns.setDefaultResultOrder("ipv4first");

if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === undefined) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

function toCompactCompany(company: CompanyRelation): Record<string, unknown> {
  const raw = company as Record<string, unknown>;
  return {
    coId: raw.coId ?? raw.CoId ?? raw.id ?? null,
    coName: raw.coName ?? raw.CoName ?? raw.name ?? null,
    partyId: raw.partyId ?? raw.PartyId ?? null,
    partyName: raw.partyName ?? raw.PartyName ?? null,
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      userName?: string;
      password?: string;
      rememberMe?: boolean;
    } | null;

    const identifier = (body?.email ?? body?.userName ?? "").trim();
    const password = (body?.password ?? "").trim();

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "UserID and password are required." },
        { status: 400 }
      );
    }

    // 1. Server-side authentication
    const authResult = await authenticateUser({
      email: identifier,
      userName: identifier,
      password,
      rememberMe: Boolean(body?.rememberMe),
    });

    if (!authResult.success || !authResult.token) {
      console.error("Login failed in /api/auth/login:", authResult.error);
      return NextResponse.json(
        { error: authResult.error || "Authentication failed" },
        { status: 401 }
      );
    }

    const token = authResult.token;
    const userId = authResult.userId ?? 576;
    const mbm = authResult.mbm ?? null;

    // 2. Server-side company list fetch
    const companies: CompanyRelation[] = await fetchCompanyList(userId, token);

    if (!companies || companies.length === 0) {
      return NextResponse.json(
        { error: "No Parties Found" },
        { status: 404 }
      );
    }

    const selectedCompany = companies[0];

    const normalizedMbm: string | number | undefined =
      typeof mbm === "string" || typeof mbm === "number"
        ? mbm
        : mbm && typeof mbm === "object"
        ? JSON.stringify(mbm)
        : undefined;

    // 3. Store compact session data in HTTP-only cookie to keep Set-Cookie headers small
    await createSession({
      token,
      userId,
      Mbm: normalizedMbm,
      selectedCompany: toCompactCompany(selectedCompany),
    });

    return NextResponse.json({
      success: true,
      token,
      userId,
      mbm,
      companies,
      selectedCompany,
      redirectTo: "/dashboard",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to connect to server.";
    console.error("Unhandled error in /api/auth/login:", message);
    return NextResponse.json(
      { error: `Server Auth Error: ${message}` },
      { status: 500 }
    );
  }
}