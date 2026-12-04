// services/apiService.ts
import { authStore, type CompanyRelation } from "@/store/authStore";
import { fetchAndProcessDashData } from "@/services/dashboardService";
import { getHardCodedUsersForUser } from "@/services/permissionService";

export type { CompanyRelation };

export const BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://webapistaging-bxbefmgmbgh0fyg3.uaenorth-01.azurewebsites.net"
).replace(/\/+$/, "");

export interface CDRelation extends CompanyRelation {
  CompanyID?: number;
  selected?: boolean;
}

export interface Company {
  ID: number;
  PName: string;
  City: string;
  PicLight: string;
  PicDark: string;
  Pcode: string;
  DealerCode: number;
  Qtyuser: boolean;
  WebApiD: string;
  Sfc1: number;
  Sfc2: number;
  Std1: number;
  Std2: number;
  punjab: boolean;
  FCode: number;
  Stype: string;
  IsDealer: boolean;
  DCode: string | null;
}

export interface ResultSet<T> {
  ResultObj: T | null;
  [key: string]: unknown;
}

export interface UserSessionData {
  token: string;
  userId?: number | string;
  Mbm?: unknown;
  cdRelation: CDRelation;
  company: Company;
  FCode: number;
  IsFranchise: boolean;
  IsDealer: boolean;
  IsSpecialUser?: boolean;
  [key: string]: unknown;
}

export interface ChangeCompanyResult {
  success: boolean;
  error?: string;
  redirectTo?: string;
}

export interface AuthCredentials {
  email?: string;
  userName?: string;
  password: string;
  rememberMe?: boolean;
}

export interface AuthUserResult {
  success: boolean;
  token: string | null;
  userId: number | string;
  mbm: unknown;
  userData: Record<string, unknown> | null;
  raw?: unknown;
  error?: string;
}

function extractCompanyArray(payload: unknown): CompanyRelation[] {
  if (Array.isArray(payload)) {
    return payload as CompanyRelation[];
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.ResultObj)) return obj.ResultObj as CompanyRelation[];
    if (Array.isArray(obj.data)) return obj.data as CompanyRelation[];
    if (Array.isArray(obj.value)) return obj.value as CompanyRelation[];
    return [payload as CompanyRelation];
  }
  return [];
}

export async function authenticateUser(
  credentials: AuthCredentials
): Promise<AuthUserResult> {
  const loginEndpoint = `${BASE_URL}/api/Login/LoginNewDdts`;
  const identifier = credentials.email ?? credentials.userName ?? "";

  try {
    const loginRes = await fetch(loginEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
      },
      body: JSON.stringify({
        email: identifier,
        userName: identifier,
        password: credentials.password,
        rememberMe: credentials.rememberMe ?? false,
      }),
      cache: "no-store",
    });

    if (!loginRes.ok) {
      const errorText = await loginRes.text().catch(() => "");
      return {
        success: false,
        token: null,
        userId: 576,
        mbm: null,
        userData: null,
        error:
          errorText.trim() || `Backend Auth Error (Status: ${loginRes.status})`,
      };
    }

    const rawText = await loginRes.text();
    let result: Record<string, unknown> | null = null;

    try {
      const parsed = JSON.parse(rawText);
      if (typeof parsed === "string" && parsed.trim().length > 0) {
        return {
          success: true,
          token: parsed.trim(),
          userId: 576,
          mbm: null,
          userData: { token: parsed.trim(), userId: 576 },
          raw: parsed,
        };
      }
      if (parsed && typeof parsed === "object") {
        result = parsed as Record<string, unknown>;
      }
    } catch {
      const cleaned = rawText.trim().replace(/^"+|"+$/g, "");
      if (cleaned.length > 0 && cleaned.toLowerCase() !== "null") {
        return {
          success: true,
          token: cleaned,
          userId: 576,
          mbm: null,
          userData: { token: cleaned, userId: 576 },
          raw: cleaned,
        };
      }
    }

    if (!result) {
      return {
        success: false,
        token: null,
        userId: 576,
        mbm: null,
        userData: null,
        error: "Authentication failed",
      };
    }

    const nested =
      result.ResultObj && typeof result.ResultObj === "object"
        ? (result.ResultObj as Record<string, unknown>)
        : result;

    const rawToken =
      (typeof result.token === "string" && result.token) ||
      (typeof result.Token === "string" && result.Token) ||
      (typeof nested.token === "string" && nested.token) ||
      (typeof nested.Token === "string" && nested.Token) ||
      (typeof result.ResultObj === "string" && result.ResultObj) ||
      null;

    const isExplicitSuccess =
      typeof result.successful === "boolean"
        ? result.successful
        : typeof result.Successful === "boolean"
        ? result.Successful
        : typeof result.success === "boolean"
        ? result.success
        : typeof result.Success === "boolean"
        ? result.Success
        : Boolean(rawToken);

    if (!isExplicitSuccess || !rawToken) {
      const apiError =
        (typeof result.error === "string" && result.error) ||
        (typeof result.Error === "string" && result.Error) ||
        (typeof result.message === "string" && result.message) ||
        (typeof result.Message === "string" && result.Message) ||
        `Authentication failed (keys: ${
          Object.keys(result).join(", ") || "none"
        })`;

      return {
        success: false,
        token: null,
        userId: 576,
        mbm: null,
        userData: null,
        raw: result,
        error: apiError,
      };
    }

    const userId =
      (typeof result.id === "number" || typeof result.id === "string"
        ? result.id
        : undefined) ??
      (typeof result.userId === "number" || typeof result.userId === "string"
        ? result.userId
        : undefined) ??
      (typeof nested.id === "number" || typeof nested.id === "string"
        ? nested.id
        : undefined) ??
      (typeof nested.userId === "number" || typeof nested.userId === "string"
        ? nested.userId
        : undefined) ??
      576;

    const mbm = result.mbm ?? result.Mbm ?? nested.mbm ?? nested.Mbm ?? null;

    return {
      success: true,
      token: rawToken,
      userId,
      mbm,
      userData: {
        ...nested,
        ...result,
        token: rawToken,
        userId,
        Mbm: mbm,
      },
      raw: result,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to connect to Azure API.";
    return {
      success: false,
      token: null,
      userId: 576,
      mbm: null,
      userData: null,
      error: `Network Connection Error: ${message}`,
    };
  }
}

export async function fetchCompanyList(
  userId: number | string = 576,
  token?: string | null
): Promise<CompanyRelation[]> {
  const activeToken = token ?? authStore.getToken();
  const companyEndpoint = `${BASE_URL}/api/Company/GetCompanyList/${userId}/true`;

  try {
    const res = await fetch(companyEndpoint, {
      method: "GET",
      headers: {
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return [];
    }

    const companyPayload = await res.json();
    const companies = extractCompanyArray(companyPayload);

    if (companies.length > 0 && typeof window !== "undefined") {
      authStore.setCompanyList(companies);
    }

    return companies;
  } catch {
    return [];
  }
}

export async function ChangeCompany(
  cDRelation: CDRelation
): Promise<ChangeCompanyResult> {
  const previousToken = authStore.getToken();
  const errorMsg = "Error in changing company";

  const revertAndLogout = (): ChangeCompanyResult => {
    authStore.setToken(previousToken);
    authStore.logoutAndRedirect(errorMsg);
    return { success: false, error: errorMsg };
  };

  // 1. Reset any existing selected flags on companies
  const updatedRelation: CDRelation = {
    ...cDRelation,
    selected: false,
  };

  const currentList = authStore.getCompanyList().map((item) => ({
    ...item,
    selected: false,
  }));
  authStore.setCompanyList(currentList);

  try {
    const authHeaders: HeadersInit = {
      Accept: "application/json",
      ...(previousToken ? { Authorization: `Bearer ${previousToken}` } : {}),
    };

    // 2. Fetch Company Details
    const detailsRes = await fetch(
      `${BASE_URL}/api/Company/GetCompanyDetails/${cDRelation.CompanyID}`,
      {
        method: "GET",
        headers: authHeaders,
      }
    );

    if (!detailsRes.ok) {
      return revertAndLogout();
    }

    const detailsData = (await detailsRes.json()) as ResultSet<Company>;
    const company = detailsData?.ResultObj;

    if (!company) {
      return revertAndLogout();
    }

    // 3. Request New Token
    const tokenRes = await fetch(
      `${BASE_URL}/api/Login/ChangeCompany/0/${cDRelation.CompanyID}`,
      {
        method: "GET",
        headers: {
          ...authHeaders,
          Accept: "application/json, text/plain, */*",
        },
      }
    );

    if (!tokenRes.ok) {
      return revertAndLogout();
    }

    const rawTokenText = await tokenRes.text();
    let newToken: string | null = null;

    try {
      const parsed = JSON.parse(rawTokenText);
      if (typeof parsed === "string") {
        newToken = parsed;
      } else if (parsed && typeof parsed === "object" && "ResultObj" in parsed) {
        newToken = typeof parsed.ResultObj === "string" ? parsed.ResultObj : null;
      }
    } catch {
      const cleaned = rawTokenText.trim().replace(/^"+|"+$/g, "");
      newToken =
        cleaned.length > 0 && cleaned.toLowerCase() !== "null" ? cleaned : null;
    }

    if (!newToken) {
      return revertAndLogout();
    }

    // 4. Replace token & save user data
    authStore.setToken(newToken);
    authStore.setSelectedCompany(updatedRelation);

    const isFranchise = company.Stype === "F";
    const isDealer =
      Boolean(company.IsDealer) ||
      (typeof company.DCode === "string" && company.DCode.trim().length > 0);

    const existingUserData = authStore.getUserData() ?? {};
    const rawUserId =
      existingUserData.UserID ?? existingUserData.userId ?? existingUserData.id;
    const numericUserId =
      rawUserId !== undefined && rawUserId !== null ? Number(rawUserId) : NaN;

    const permissions = !Number.isNaN(numericUserId)
      ? await getHardCodedUsersForUser(numericUserId)
      : null;

    const updatedUserData: UserSessionData = {
      ...existingUserData,
      token: newToken,
      cdRelation: updatedRelation,
      company,
      FCode: company.FCode,
      IsFranchise: isFranchise,
      IsDealer: isDealer,
      ...(permissions ? { IsSpecialUser: permissions.IsSpecialUser } : {}),
    };

    authStore.setUserData(updatedUserData);

    // 5. Fetch & process dashboard data after company/token update
    const dashResult = await fetchAndProcessDashData({
      rCode: updatedRelation.rCode ?? "",
      webApiD: company.WebApiD,
      previousToken,
      selectedRelation: updatedRelation,
      company,
    });

    if (!dashResult.success) {
      return { success: false, error: dashResult.error };
    }

    return { success: true, redirectTo: dashResult.redirectTo };
  } catch {
    return revertAndLogout();
  }
}