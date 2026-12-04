import { BASE_URL, type ResultSet } from "@/services/apiService";
import {
  authStore,
  selectionStore,
  type CompanyRelation,
} from "@/store/authStore";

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
  Stype: string; // 'F' means franchise
  IsDealer: boolean;
  DCode: string | null; // nullable in the DB
}

export interface Schedule {
  Mkey: number;
  WebApiID: number;
  WebApiI: string;
  Uac: boolean;
  Completed: boolean | null;
  Cat: string;
  Tm: string;
  Date: string; // ISO date
  db: string;
  Period: string | null;
  Ac: boolean | null;
  ReducedTime?: string;
}

export interface Party {
  Mkey: number;
  Code: number;
  Name: string;
  Balance: number;
  Smode: string;
  GmEarlyFinish: number | null;
  Ls1EarlyFinish: number | null;
  AkopenEarlyFinish: number | null;
  Ls2EarlyFinish: number | null;
  AkcloseEarlyFinish: number | null;
  Ls3EarlyFinish: number | null;
}

export interface DashBoardData {
  party: Party | null;
  sch: Schedule[] | null;
}

export interface PartyGroup {
  ID: number;
  Name: string | null;
  BF: number;
  Ins: number;
  Final: number;
  L1: number;
  L2: number;
  T1: string | null;
  T2: string | null;
  Mob1: string | null;
  Mob2: string | null;
  Mob3: string | null;
  Mob4: string | null;
  PartyAccountId: number | null;
}

export interface ExtendedResultSet<T> extends ResultSet<T> {
  IsSuccess?: boolean;
  isSuccess?: boolean;
  Success?: boolean;
  success?: boolean;
  resultObj?: T;
}

export interface ChangeCompanyResult {
  success: boolean;
  error?: string;
  company?: Company;
  token?: string;
}

export interface ChangeScheduleResult {
  success: boolean;
  error?: string;
}

type WebSocketRefreshHandler = () => void | Promise<void>;
let webSocketRefreshHandler: WebSocketRefreshHandler | null = null;

export function registerWebSocketRefreshHandler(
  handler: WebSocketRefreshHandler | null
): void {
  webSocketRefreshHandler = handler;
}

export async function refreshWebSocketConnection(): Promise<void> {
  if (webSocketRefreshHandler) {
    await webSocketRefreshHandler();
  }
}

type ChangeScheduleHandler = (
  schedule: Schedule
) => Promise<ChangeScheduleResult> | ChangeScheduleResult;

let changeScheduleHandler: ChangeScheduleHandler | null = null;

export function registerChangeScheduleHandler(
  handler: ChangeScheduleHandler | null
): void {
  changeScheduleHandler = handler;
}

function navigateToRoute(path: string): void {
  if (typeof window === "undefined") return;
  const targetUrl =
    path.startsWith("http://") || path.startsWith("https://")
      ? path
      : `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
  window.location.replace(targetUrl);
}

function extractResultObj<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;
  if (obj.ResultObj !== undefined && obj.ResultObj !== null) {
    return obj.ResultObj as T;
  }
  if (obj.resultObj !== undefined && obj.resultObj !== null) {
    return obj.resultObj as T;
  }
  return null;
}

function formatPeriodForApi(period: string | null | undefined): string {
  if (!period) return "";
  const parsed = new Date(period);
  if (Number.isNaN(parsed.getTime())) {
    return period.trim();
  }

  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const day = String(parsed.getUTCDate()).padStart(2, "0");
  const hours = String(parsed.getUTCHours()).padStart(2, "0");
  const minutes = String(parsed.getUTCMinutes()).padStart(2, "0");
  const seconds = String(parsed.getUTCSeconds()).padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}Z`;
}

export function IsSuccessfulAndNotNull<T>(
  resultSet: ExtendedResultSet<T> | null | undefined
): resultSet is ExtendedResultSet<NonNullable<T>> & {
  ResultObj: NonNullable<T>;
} {
  if (!resultSet) return false;

  const hasExplicitFlag =
    typeof resultSet.IsSuccess === "boolean" ||
    typeof resultSet.isSuccess === "boolean" ||
    typeof resultSet.Success === "boolean" ||
    typeof resultSet.success === "boolean";

  const isSuccess = hasExplicitFlag
    ? Boolean(
        resultSet.IsSuccess ??
          resultSet.isSuccess ??
          resultSet.Success ??
          resultSet.success
      )
    : true;

  const extracted = extractResultObj<NonNullable<T>>(resultSet);
  if (isSuccess && extracted !== null && extracted !== undefined) {
    (resultSet as { ResultObj: NonNullable<T> }).ResultObj = extracted;
    return true;
  }
  return false;
}

function sortPartyGroupsByNameAsc(groups: PartyGroup[]): PartyGroup[] {
  return [...groups].sort((a, b) => {
    const nameA = (a.Name ?? "").trim();
    const nameB = (b.Name ?? "").trim();
    return nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
  });
}

function unwrapRelationRecord(
  input: unknown
): Record<string, unknown> | null {
  if (!input || typeof input !== "object") return null;
  const obj = input as Record<string, unknown>;

  if (Array.isArray(obj.resultObj) && obj.resultObj.length > 0) {
    const first = obj.resultObj[0];
    if (first && typeof first === "object") {
      return first as Record<string, unknown>;
    }
  }

  if (Array.isArray(obj.ResultObj) && obj.ResultObj.length > 0) {
    const first = obj.ResultObj[0];
    if (first && typeof first === "object") {
      return first as Record<string, unknown>;
    }
  }

  return obj;
}

function resolveCompanyFromStore(): Record<string, unknown> | null {
  const userData = authStore.getUserData() ?? {};

  const fromUserCompany = unwrapRelationRecord(userData.company);
  if (fromUserCompany) return fromUserCompany;

  const fromUserCdRelation = unwrapRelationRecord(userData.cdRelation);
  if (fromUserCdRelation) return fromUserCdRelation;

  const fromSelected = unwrapRelationRecord(authStore.getSelectedCompany());
  if (fromSelected) return fromSelected;

  const list = authStore.getCompanyList();
  if (Array.isArray(list) && list.length > 0) {
    const fromList = unwrapRelationRecord(list[0]);
    if (fromList) return fromList;
  }

  return null;
}

function getDataBaseUrl(overrideWebApiD?: string | null): string {
  if (overrideWebApiD && overrideWebApiD.trim().length > 0) {
    return overrideWebApiD.trim().replace(/\/+$/, "");
  }

  const companyObj = resolveCompanyFromStore();
  const candidate =
    (typeof companyObj?.WebApiD === "string" && companyObj.WebApiD) ||
    (typeof companyObj?.webApiD === "string" && companyObj.webApiD) ||
    "";

  return candidate.trim().length > 0
    ? candidate.trim().replace(/\/+$/, "")
    : BASE_URL;
}

function getInvoiceBaseUrl(
  company?: Record<string, unknown> | Partial<Company> | null,
  sch?: Record<string, unknown> | Schedule | null
): string {
  const schObj = (sch ?? {}) as Record<string, unknown>;
  const compObj = (company ?? {}) as Record<string, unknown>;
  const candidate =
    (typeof schObj.WebApiI === "string" && schObj.WebApiI) ||
    (typeof schObj.webApiI === "string" && schObj.webApiI) ||
    (typeof compObj.WebApiD === "string" && compObj.WebApiD) ||
    (typeof compObj.webApiD === "string" && compObj.webApiD) ||
    BASE_URL;
  return candidate.trim().replace(/\/+$/, "");
}

function resolveIsSpecialUser(userData: Record<string, unknown>): boolean {
  if (typeof userData.IsSpecialUser === "boolean") {
    return userData.IsSpecialUser;
  }
  const permissions =
    userData.permissions && typeof userData.permissions === "object"
      ? (userData.permissions as { IsSpecialUser?: boolean })
      : null;
  return Boolean(permissions?.IsSpecialUser);
}

function parseTokenResponseText(rawText: string): string | null {
  try {
    const parsed = JSON.parse(rawText);
    if (typeof parsed === "string") {
      return parsed.trim().length > 0 ? parsed : null;
    }
    if (parsed && typeof parsed === "object") {
      const val =
        (parsed as { ResultObj?: unknown; resultObj?: unknown }).ResultObj ??
        (parsed as { resultObj?: unknown }).resultObj;
      return typeof val === "string" && val.trim().length > 0 ? val : null;
    }
  } catch {
    const cleaned = rawText.trim().replace(/^"+|"+$/g, "");
    if (cleaned.length > 0 && cleaned.toLowerCase() !== "null") {
      return cleaned;
    }
  }
  return null;
}

function resetCompanySelectedFlags(): void {
  selectionStore.setCompanySelected(false);

  const currentUserData = authStore.getUserData() ?? {};
  const updatedList = authStore.getCompanyList().map((item) =>
    item && typeof item === "object" ? { ...item, selected: false } : item
  );

  if (updatedList.length > 0) {
    authStore.setCompanyList(updatedList);
  }

  authStore.setUserData({
    ...currentUserData,
    IsCompanySelected: false,
  });
}

function normalizeCompany(raw: Record<string, unknown>): Company {
  const dCode = (raw.DCode ?? raw.dCode ?? null) as string | null;
  const isDealer =
    Boolean(raw.IsDealer ?? raw.isDealer) ||
    (typeof dCode === "string" && dCode.trim().length > 0);

  return {
    ...(raw as unknown as Company),
    ID: Number(raw.ID ?? raw.id ?? raw.companyID ?? 0),
    PName: String(raw.PName ?? raw.pName ?? ""),
    City: String(raw.City ?? raw.city ?? ""),
    PicLight: String(raw.PicLight ?? raw.picLight ?? ""),
    PicDark: String(raw.PicDark ?? raw.picDark ?? ""),
    Pcode: String(raw.Pcode ?? raw.pcode ?? ""),
    DealerCode: Number(raw.DealerCode ?? raw.dealerCode ?? 0),
    Qtyuser: Boolean(raw.Qtyuser ?? raw.qtyuser),
    WebApiD: String(raw.WebApiD ?? raw.webApiD ?? ""),
    Sfc1: Number(raw.Sfc1 ?? raw.sfc1 ?? 0),
    Sfc2: Number(raw.Sfc2 ?? raw.sfc2 ?? 0),
    Std1: Number(raw.Std1 ?? raw.std1 ?? 0),
    Std2: Number(raw.Std2 ?? raw.std2 ?? 0),
    punjab: Boolean(raw.punjab ?? raw.Punjab),
    FCode: Number(raw.FCode ?? raw.fCode ?? 0),
    Stype: String(raw.Stype ?? raw.stype ?? ""),
    IsDealer: isDealer,
    DCode: dCode,
  };
}

function normalizeSchedule(raw: Record<string, unknown>): Schedule {
  return {
    ...(raw as unknown as Schedule),
    Mkey: Number(raw.Mkey ?? raw.mkey ?? 0),
    WebApiID: Number(raw.WebApiID ?? raw.webApiID ?? 0),
    WebApiI: String(raw.WebApiI ?? raw.webApiI ?? ""),
    Uac: Boolean(raw.Uac ?? raw.uac),
    Completed:
      raw.Completed !== undefined
        ? (raw.Completed as boolean | null)
        : raw.completed !== undefined
        ? (raw.completed as boolean | null)
        : null,
    Cat: String(raw.Cat ?? raw.cat ?? ""),
    Tm: String(raw.Tm ?? raw.tm ?? ""),
    Date: String(raw.Date ?? raw.date ?? ""),
    db: String(raw.db ?? raw.Db ?? ""),
    Period:
      raw.Period !== undefined
        ? (raw.Period as string | null)
        : raw.period !== undefined
        ? (raw.period as string | null)
        : null,
    Ac:
      raw.Ac !== undefined
        ? (raw.Ac as boolean | null)
        : raw.ac !== undefined
        ? (raw.ac as boolean | null)
        : null,
    ReducedTime:
      typeof raw.ReducedTime === "string"
        ? raw.ReducedTime
        : typeof raw.reducedTime === "string"
        ? raw.reducedTime
        : undefined,
  };
}

function normalizeParty(raw: Record<string, unknown>): Party {
  return {
    ...(raw as unknown as Party),
    Mkey: Number(raw.Mkey ?? raw.mkey ?? 0),
    Code: Number(raw.Code ?? raw.code ?? 0),
    Name: String(raw.Name ?? raw.name ?? ""),
    Balance: Number(raw.Balance ?? raw.balance ?? 0),
    Smode: String(raw.Smode ?? raw.smode ?? ""),
    GmEarlyFinish: (raw.GmEarlyFinish ?? raw.gmEarlyFinish ?? null) as
      | number
      | null,
    Ls1EarlyFinish: (raw.Ls1EarlyFinish ?? raw.ls1EarlyFinish ?? null) as
      | number
      | null,
    AkopenEarlyFinish: (raw.AkopenEarlyFinish ??
      raw.akopenEarlyFinish ??
      null) as number | null,
    Ls2EarlyFinish: (raw.Ls2EarlyFinish ?? raw.ls2EarlyFinish ?? null) as
      | number
      | null,
    AkcloseEarlyFinish: (raw.AkcloseEarlyFinish ??
      raw.akcloseEarlyFinish ??
      null) as number | null,
    Ls3EarlyFinish: (raw.Ls3EarlyFinish ?? raw.ls3EarlyFinish ?? null) as
      | number
      | null,
  };
}

export async function ChangeCompany(
  cDRelation: CompanyRelation
): Promise<ChangeCompanyResult> {
  const errorMessage = "Error in changing company";
  const previousToken = authStore.getToken();

  resetCompanySelectedFlags();

  const failAndLogout = (detail?: string): ChangeCompanyResult => {
    if (detail) {
      console.warn("ChangeCompany failed:", detail);
    }
    authStore.logoutAndRedirect(errorMessage);
    return { success: false, error: errorMessage };
  };

  try {
    const rawRel =
      unwrapRelationRecord(cDRelation) ?? ({} as Record<string, unknown>);
    const fallbackRel =
      unwrapRelationRecord(authStore.getSelectedCompany()) ??
      ({} as Record<string, unknown>);

    const companyId =
      rawRel.companyID ??
      rawRel.CompanyID ??
      rawRel.coId ??
      rawRel.CoId ??
      rawRel.companyId ??
      rawRel.CompanyCode ??
      rawRel.CoCode ??
      rawRel.CompID ??
      rawRel.ID ??
      rawRel.id ??
      rawRel.Mkey ??
      rawRel.Code ??
      rawRel.partyId ??
      rawRel.PartyId ??
      rawRel.rCode ??
      fallbackRel.companyID ??
      fallbackRel.CompanyID ??
      fallbackRel.coId ??
      fallbackRel.CoId ??
      fallbackRel.ID ??
      fallbackRel.id ??
      fallbackRel.rCode;

    if (
      companyId === undefined ||
      companyId === null ||
      String(companyId).trim() === ""
    ) {
      return failAndLogout("Missing companyId in cDRelation");
    }

    const resolvedIdStr = String(companyId).trim();
    const encodedId = encodeURIComponent(resolvedIdStr);
    const headers: Record<string, string> = {
      Accept: "application/json, text/plain, */*",
    };
    if (previousToken && previousToken.trim().length > 0) {
      headers.Authorization = `Bearer ${previousToken.trim()}`;
    }

    const detailsRes = await fetch(
      `${BASE_URL}/api/Company/GetCompanyDetails/${encodedId}`,
      {
        method: "GET",
        headers,
      }
    );

    if (!detailsRes.ok) {
      return failAndLogout(`GetCompanyDetails status ${detailsRes.status}`);
    }

    const detailsPayload = await detailsRes.json();
    const rawCompany = extractResultObj<Record<string, unknown>>(detailsPayload);

    if (!rawCompany || typeof rawCompany !== "object") {
      return failAndLogout("GetCompanyDetails returned empty ResultObj");
    }

    const company = normalizeCompany(rawCompany);

    const tokenRes = await fetch(
      `${BASE_URL}/api/Login/ChangeCompany/0/${encodedId}`,
      {
        method: "GET",
        headers,
      }
    );

    if (!tokenRes.ok) {
      return failAndLogout(`ChangeCompany status ${tokenRes.status}`);
    }

    const newToken = parseTokenResponseText(await tokenRes.text());
    if (!newToken) {
      return failAndLogout("ChangeCompany returned empty token");
    }

    authStore.setToken(newToken);

    const resolvedRCode =
      rawRel.rCode ??
      rawRel.RCode ??
      rawRel.partyId ??
      rawRel.PartyId ??
      fallbackRel.rCode ??
      resolvedIdStr;

    const markedRelation: CompanyRelation = {
      ...rawRel,
      companyID: companyId,
      CompanyID:
        (rawRel as { CompanyID?: unknown }).CompanyID ?? companyId,
      rCode: String(resolvedRCode),
      selected: true,
    };

    authStore.setSelectedCompany(markedRelation);
    selectionStore.setCompanySelected(true);

    const isFranchise = company.Stype === "F";
    const isDealer = company.IsDealer;

    const existingUserData = authStore.getUserData() ?? {};
    authStore.setUserData({
      ...existingUserData,
      token: newToken,
      cdRelation: markedRelation,
      company,
      FCode: company.FCode,
      IsFranchise: isFranchise,
      IsDealer: isDealer,
      IsCompanySelected: true,
    });

    return {
      success: true,
      company,
      token: newToken,
    };
  } catch (err) {
    return failAndLogout(
      err instanceof Error ? err.message : "Unexpected error in ChangeCompany"
    );
  }
}

export function getCurrentPakistanTime(): Date {
  const pkString = new Date().toLocaleString("en-US", {
    timeZone: "Asia/Karachi",
  });
  return new Date(pkString);
}

export function IsOpen(schedule: Schedule): boolean {
  if (!schedule.ReducedTime) return false;
  const reducedMs = new Date(schedule.ReducedTime).getTime();
  if (Number.isNaN(reducedMs)) return false;

  return Boolean(
    schedule.Uac &&
      !schedule.Completed &&
      reducedMs > getCurrentPakistanTime().getTime()
  );
}

export function SetReducedTime(
  sch: Schedule | null,
  party: Party | null
): void {
  if (!sch || !party || !sch.Period) {
    return;
  }

  const minutes =
    sch.Cat === "G M"
      ? party.GmEarlyFinish
      : sch.Cat === "L S 1"
      ? party.Ls1EarlyFinish
      : sch.Cat === "A K . O P E N"
      ? party.AkopenEarlyFinish
      : sch.Cat === "L S 2"
      ? party.Ls2EarlyFinish
      : sch.Cat === "A K . C L O S E"
      ? party.AkcloseEarlyFinish
      : sch.Cat === "L S 3"
      ? party.Ls3EarlyFinish
      : 0;

  const periodMs = new Date(sch.Period).getTime();
  if (Number.isNaN(periodMs)) return;

  sch.ReducedTime = new Date(
    periodMs - (minutes ?? 0) * 60_000
  ).toISOString();
}

export function setSch(newSch: Schedule | null): void {
  const existingUserData = authStore.getUserData() ?? {};
  const currentParty: Party | null =
    existingUserData.party && typeof existingUserData.party === "object"
      ? normalizeParty(existingUserData.party as Record<string, unknown>)
      : null;

  const normalizedSch = newSch
    ? normalizeSchedule(newSch as unknown as Record<string, unknown>)
    : null;

  if (normalizedSch) {
    SetReducedTime(normalizedSch, currentParty);
  }

  authStore.setUserData({
    ...existingUserData,
    RepeatData: null,
    Sch: normalizedSch,
    InvoiceLink: normalizedSch?.WebApiI ?? null,
    IsScheduleSelected: Boolean(normalizedSch),
  });
}

export async function GetScheduleList(
  notall: boolean,
  isSelected: boolean = false
): Promise<Schedule[]> {
  const userData = authStore.getUserData() ?? {};
  const currentParty: Party | null =
    userData.party && typeof userData.party === "object"
      ? normalizeParty(userData.party as Record<string, unknown>)
      : null;

  const dataBaseUrl = getDataBaseUrl();
  const token =
    authStore.getToken() ||
    (typeof userData.token === "string" ? userData.token : null);

  async function requestSchedules(
    flagNotAll: boolean,
    flagSelected: boolean
  ): Promise<Schedule[]> {
    const url = `${dataBaseUrl}/api/Ddts/GetScheduleList/${flagNotAll}/${flagSelected}`;

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (token && token.trim().length > 0) {
      headers.Authorization = `Bearer ${token.trim()}`;
    }

    const res = await fetch(url, {
      method: "GET",
      headers,
    });

    if (!res.ok) {
      return [];
    }

    const raw = await res.json();
    const rawList = extractResultObj<unknown[]>(raw);

    if (!Array.isArray(rawList)) {
      return [];
    }

    return rawList.map((entry) =>
      normalizeSchedule((entry ?? {}) as Record<string, unknown>)
    );
  }

  let schedules = await requestSchedules(notall, isSelected);

  if (schedules.length === 0 && notall) {
    schedules = await requestSchedules(false, false);
  }

  for (const item of schedules) {
    SetReducedTime(item, currentParty);
  }

  const latestUserData = authStore.getUserData() ?? {};
  authStore.setUserData({
    ...latestUserData,
    ...(schedules.length > 0 ? { AllSch: schedules } : {}),
    IsCompanySelected: latestUserData.IsCompanySelected ?? true,
    IsScheduleSelected: latestUserData.IsScheduleSelected ?? false,
  });

  return schedules;
}

export async function GetPartyGroup(
  partyParam?: Party | null
): Promise<PartyGroup[]> {
  const userData = authStore.getUserData() ?? {};
  const isSpecial = resolveIsSpecialUser(userData);
  const dataBaseUrl = getDataBaseUrl();

  let endpoint: string;

  if (isSpecial) {
    endpoint = `${dataBaseUrl}/api/Ddts/GetAllPartyGroupsForApp`;
  } else {
    const currentParty: Party | null =
      partyParam !== undefined
        ? partyParam
        : userData.party && typeof userData.party === "object"
        ? normalizeParty(userData.party as Record<string, unknown>)
        : null;

    if (!currentParty || Number(currentParty.Mkey) <= 0) {
      return [];
    }

    endpoint = `${dataBaseUrl}/api/Ddts/GetPartyGroupsWithPartyId/${currentParty.Mkey}`;
  }

  const token = authStore.getToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token && token.trim().length > 0) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const res = await fetch(endpoint, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    return [];
  }

  const response =
    (await res.json()) as ExtendedResultSet<PartyGroup[] | null> | null;

  if (IsSuccessfulAndNotNull(response)) {
    const rawGroups = Array.isArray(response.ResultObj) ? response.ResultObj : [];
    const sortedGroups = sortPartyGroupsByNameAsc(rawGroups);

    const latestUserData = authStore.getUserData() ?? {};
    authStore.setUserData({
      ...latestUserData,
      OwnedPartyGroup: sortedGroups,
    });

    return sortedGroups;
  }

  return [];
}

export async function setParty(newParty: Party | null): Promise<void> {
  const existingUserData = authStore.getUserData() ?? {};

  const oldParty: Party | null =
    existingUserData.party && typeof existingUserData.party === "object"
      ? normalizeParty(existingUserData.party as Record<string, unknown>)
      : null;

  const normalizedParty = newParty
    ? normalizeParty(newParty as unknown as Record<string, unknown>)
    : null;

  const rawSch = existingUserData.Sch ?? existingUserData.sch ?? null;

  if (Array.isArray(rawSch)) {
    for (const item of rawSch as Schedule[]) {
      SetReducedTime(item, normalizedParty);
    }
  } else if (rawSch && typeof rawSch === "object") {
    SetReducedTime(rawSch as Schedule, normalizedParty);
  }

  const updatedUserData: Record<string, unknown> = {
    ...existingUserData,
    party: normalizedParty,
    ...(rawSch !== null ? { Sch: rawSch } : {}),
  };
  authStore.setUserData(updatedUserData);

  if (
    normalizedParty !== null &&
    Number(normalizedParty.Mkey) > 0 &&
    oldParty?.Mkey !== normalizedParty.Mkey
  ) {
    await GetPartyGroup(normalizedParty);
  }
}

function resolveRCodeFromStore(): string {
  const state = authStore.getUserData() ?? {};
  const cdRel = unwrapRelationRecord(state.cdRelation) ?? {};
  const selRel = unwrapRelationRecord(authStore.getSelectedCompany()) ?? {};
  const listFirst = unwrapRelationRecord(authStore.getCompanyList()[0]) ?? {};

  const candidate =
    cdRel.rCode ??
    cdRel.RCode ??
    selRel.rCode ??
    selRel.RCode ??
    listFirst.rCode ??
    listFirst.RCode ??
    state.rCode ??
    "";

  return String(candidate).trim();
}

export async function ChangeSchedule(
  scheduleInput: Schedule
): Promise<ChangeScheduleResult> {
  if (changeScheduleHandler) {
    return changeScheduleHandler(scheduleInput);
  }

  const schedule = normalizeSchedule(
    scheduleInput as unknown as Record<string, unknown>
  );
  const previousToken = authStore.getToken();
  selectionStore.setScheduleSelected(false);

  const revertTokenWithError = (error: string): ChangeScheduleResult => {
    authStore.setToken(previousToken);
    authStore.setUserData({
      ...(authStore.getUserData() ?? {}),
      token: previousToken,
      IsScheduleSelected: false,
    });
    return { success: false, error };
  };

  try {
    const drawHeaders: Record<string, string> = {
      Accept: "application/json, text/plain, */*",
    };
    if (previousToken && previousToken.trim().length > 0) {
      drawHeaders.Authorization = `Bearer ${previousToken.trim()}`;
    }

    const drawRes = await fetch(
      `${BASE_URL}/api/Login/ChangeDraw/${schedule.Mkey}`,
      {
        method: "GET",
        headers: drawHeaders,
      }
    );

    if (!drawRes.ok) {
      return revertTokenWithError(
        "There was an error in getting the data. Please try again later"
      );
    }

    const newToken = parseTokenResponseText(await drawRes.text());
    if (!newToken) {
      return revertTokenWithError(
        "There was an error in getting the data. Please try again later"
      );
    }

    authStore.setToken(newToken);

    const userAfterToken = authStore.getUserData() ?? {};
    const activeCompany =
      userAfterToken.company && typeof userAfterToken.company === "object"
        ? normalizeCompany(userAfterToken.company as Record<string, unknown>)
        : null;

    const isFranchise =
      typeof userAfterToken.IsFranchise === "boolean"
        ? userAfterToken.IsFranchise
        : activeCompany?.Stype === "F";

    const isDealer =
      typeof userAfterToken.IsDealer === "boolean"
        ? userAfterToken.IsDealer
        : Boolean(activeCompany?.IsDealer);

    let franMkeys: number[] = [0, 0, 0, 0, 0, 0];

    if (isFranchise || isDealer) {
      const fCode = activeCompany?.FCode ?? 0;
      const dealerCode = activeCompany?.DealerCode ?? 0;
      const invoiceBaseUrl = getInvoiceBaseUrl(activeCompany, schedule);
      const currentToken = authStore.getToken();
      const invHeaders: Record<string, string> = {
        Accept: "application/json",
      };
      if (currentToken && currentToken.trim().length > 0) {
        invHeaders.Authorization = `Bearer ${currentToken.trim()}`;
      }

      const invRes = await fetch(
        `${invoiceBaseUrl}/api/Transactions/CheckInvExist/${fCode}/${dealerCode}`,
        {
          method: "GET",
          headers: invHeaders,
        }
      );

      if (!invRes.ok) {
        return revertTokenWithError("Error in Invoice");
      }

      const invData = await invRes.json();
      const invResult = extractResultObj<number[]>(invData);

      if (!Array.isArray(invResult)) {
        return revertTokenWithError("Error in Invoice");
      }

      franMkeys = invResult;
    }

    authStore.setUserData({
      ...(authStore.getUserData() ?? {}),
      token: newToken,
      FranMkeys: franMkeys,
    });

    setSch(schedule);

    const rCode = resolveRCodeFromStore();
    const franSecondParam = franMkeys[1] ?? 0;
    const dataBaseUrl = getDataBaseUrl(activeCompany?.WebApiD);
    const tokenForDash = authStore.getToken();
    const dashHeaders: Record<string, string> = {
      Accept: "application/json",
    };
    if (tokenForDash && tokenForDash.trim().length > 0) {
      dashHeaders.Authorization = `Bearer ${tokenForDash.trim()}`;
    }

    const dashUrl = rCode
      ? `${dataBaseUrl}/api/Ddts/GetDashData/${encodeURIComponent(rCode)}/${franSecondParam}`
      : `${dataBaseUrl}/api/Ddts/GetDashData/0/${franSecondParam}`;

    const dashRes = await fetch(dashUrl, {
      method: "GET",
      headers: dashHeaders,
    });

    if (!dashRes.ok) {
      return revertTokenWithError(
        "Error. There might be no active draws for this company"
      );
    }

    const dashPayload = await dashRes.json();
    const rawDashData = extractResultObj<Record<string, unknown>>(dashPayload);

    if (!rawDashData || typeof rawDashData !== "object") {
      return revertTokenWithError(
        "Error. There might be no active draws for this company"
      );
    }

    const rawParty = (rawDashData.party ?? rawDashData.Party ?? null) as Record<
      string,
      unknown
    > | null;
    const rawSch = rawDashData.sch ?? rawDashData.Sch ?? null;

    if (!rawSch || !rawParty) {
      return revertTokenWithError(
        "There was an error in getting the data. Please try again later"
      );
    }

    const parsedParty = normalizeParty(rawParty);

    const activeSchForInv: Schedule =
      (authStore.getUserData()?.Sch as Schedule | undefined) ?? schedule;
    const invoiceBaseUrl = getInvoiceBaseUrl(activeCompany, activeSchForInv);
    const tokenForBalance = authStore.getToken();
    const balanceHeaders: Record<string, string> = {
      Accept: "application/json",
    };
    if (tokenForBalance && tokenForBalance.trim().length > 0) {
      balanceHeaders.Authorization = `Bearer ${tokenForBalance.trim()}`;
    }

    let extraBalance = 0;
    if (rCode) {
      const balanceRes = await fetch(
        `${invoiceBaseUrl}/api/Inv/GetOtherBalance/${encodeURIComponent(rCode)}`,
        {
          method: "GET",
          headers: balanceHeaders,
        }
      );

      if (balanceRes.ok) {
        const balanceData = await balanceRes.json();
        const balVal = extractResultObj<number | string>(balanceData);
        if (balVal !== null && balVal !== undefined) {
          extraBalance = Number(balVal) || 0;
        }
      }
    }

    const latestStateBeforeParty = authStore.getUserData() ?? {};
    const currentParty: Party =
      latestStateBeforeParty.party &&
      typeof latestStateBeforeParty.party === "object"
        ? normalizeParty(
            latestStateBeforeParty.party as Record<string, unknown>
          )
        : parsedParty;

    const updatedParty: Party = {
      ...currentParty,
      Balance: Number(currentParty.Balance ?? 0) + extraBalance,
    };
    await setParty(updatedParty);

    selectionStore.setScheduleSelected(true);

    const formattedPeriod = formatPeriodForApi(activeSchForInv.Period);
    const encodedPeriod = encodeURIComponent(formattedPeriod);
    const tokenForDb = authStore.getToken();
    const dbHeaders: Record<string, string> = {
      Accept: "application/json",
    };
    if (tokenForDb && tokenForDb.trim().length > 0) {
      dbHeaders.Authorization = `Bearer ${tokenForDb.trim()}`;
    }

    const dbCheckRes = await fetch(
      `${invoiceBaseUrl}/api/DdtsInv/CheckAndMakeInvDatabase/${encodeURIComponent(
        activeSchForInv.Cat
      )}/${activeSchForInv.Uac}/${encodedPeriod}`,
      {
        method: "GET",
        headers: dbHeaders,
      }
    );

    if (!dbCheckRes.ok) {
      return revertTokenWithError("Error occured, the draw is not available");
    }

    const dbCheckData = await dbCheckRes.json();
    const dbOk = extractResultObj<boolean>(dbCheckData);

    if (dbOk !== true) {
      return revertTokenWithError("Error occured, the draw is not available");
    }

    await refreshWebSocketConnection();
    navigateToRoute("/dashboard");

    return { success: true };

    
  } catch {
    return revertTokenWithError(
      "There was an error in getting the data. Please try again later"
    );
  }
}

export interface FetchDashDataParams {
  rCode: string | number;
  webApiD?: string | null;
  previousToken: string | null;
  selectedRelation?: CompanyRelation | null;
  company?: Company | null;
}

export async function fetchAndProcessDashData({
  rCode,
  webApiD,
  previousToken,
  selectedRelation,
  company,
}: FetchDashDataParams): Promise<{
  success: boolean;
  error?: string;
  redirectTo?: string;
}> {
  const noActiveDrawsMsg =
    "Error. There might be no active draws for this company";
  const errorGettingDataMsg =
    "There was an error in getting the data. Please try again later";
  const invoiceErrorMsg = "Error in Invoice";

  const revertAndLogout = (message: string) => {
    authStore.setToken(previousToken);
    authStore.logoutAndRedirect(message);
    return { success: false, error: message };
  };

  try {
    selectionStore.ensureFlags();
    const dataBaseUrl = getDataBaseUrl(webApiD);
    const currentToken = authStore.getToken();
    const dashHeaders: Record<string, string> = {
      Accept: "application/json",
    };
    if (currentToken && currentToken.trim().length > 0) {
      dashHeaders.Authorization = `Bearer ${currentToken.trim()}`;
    }

    const res = await fetch(`${dataBaseUrl}/api/Ddts/GetDashData/${rCode}/0`, {
      method: "GET",
      headers: dashHeaders,
    });

    if (!res.ok) {
      return revertAndLogout(noActiveDrawsMsg);
    }

    const responseData = await res.json();
    const rawDashData = extractResultObj<Record<string, unknown>>(responseData);

    if (!rawDashData || typeof rawDashData !== "object") {
      return revertAndLogout(noActiveDrawsMsg);
    }

    const rawParty = (rawDashData.party ?? rawDashData.Party ?? null) as Record<
      string,
      unknown
    > | null;
    const rawSchList = (rawDashData.sch ?? rawDashData.Sch ?? null) as
      | unknown[]
      | null;

    if (!rawParty || !Array.isArray(rawSchList)) {
      return revertAndLogout(errorGettingDataMsg);
    }

    const parsedParty = normalizeParty(rawParty);
    parsedParty.Code = Number(rCode);
    await setParty(parsedParty);

    const normalizedSchedules = rawSchList.map((item) =>
      normalizeSchedule((item ?? {}) as Record<string, unknown>)
    );

    for (const item of normalizedSchedules) {
      SetReducedTime(item, parsedParty);
    }

    if (normalizedSchedules.length > 1) {
      const beforeAllSch = authStore.getUserData() ?? {};
      authStore.setUserData({
        ...beforeAllSch,
        AllSch: normalizedSchedules,
      });
    } else {
      const firstSch = normalizedSchedules[0] ?? null;
      const loginToken = authStore.getToken();
      const changeDrawHeaders: Record<string, string> = {
        Accept: "application/json, text/plain, */*",
      };
      if (loginToken && loginToken.trim().length > 0) {
        changeDrawHeaders.Authorization = `Bearer ${loginToken.trim()}`;
      }

      const changeDrawRes = await fetch(
        `${BASE_URL}/api/Login/ChangeDraw/${firstSch?.Mkey ?? ""}`,
        {
          method: "GET",
          headers: changeDrawHeaders,
        }
      );

      if (!changeDrawRes.ok) {
        return revertAndLogout(errorGettingDataMsg);
      }

      const newDrawToken = parseTokenResponseText(await changeDrawRes.text());
      if (!newDrawToken) {
        return revertAndLogout(errorGettingDataMsg);
      }

      authStore.setToken(newDrawToken);

      const afterTokenUserData = authStore.getUserData() ?? {};
      authStore.setUserData({
        ...afterTokenUserData,
        token: newDrawToken,
      });

      const stateAfterParty = authStore.getUserData() ?? {};
      const partyPreparedSch: Schedule | null =
        stateAfterParty.Sch && typeof stateAfterParty.Sch === "object"
          ? normalizeSchedule(stateAfterParty.Sch as Record<string, unknown>)
          : firstSch;

      setSch(partyPreparedSch);
    }

    const latestUserData = authStore.getUserData() ?? {};
    const activeCompany: Partial<Company> | null =
      company ??
      (latestUserData.company && typeof latestUserData.company === "object"
        ? normalizeCompany(latestUserData.company as Record<string, unknown>)
        : null);

    const activeSch: Schedule | null =
      latestUserData.Sch && typeof latestUserData.Sch === "object"
        ? normalizeSchedule(latestUserData.Sch as Record<string, unknown>)
        : normalizedSchedules[0] ?? null;

    const isFranchise =
      typeof latestUserData.IsFranchise === "boolean"
        ? latestUserData.IsFranchise
        : activeCompany?.Stype === "F";

    const isDealer =
      typeof latestUserData.IsDealer === "boolean"
        ? latestUserData.IsDealer
        : Boolean(activeCompany?.IsDealer);

    if (isFranchise || isDealer) {
      const fCode = activeCompany?.FCode ?? "";
      const dealerCode = activeCompany?.DealerCode ?? "";
      const invoiceBaseUrl = getInvoiceBaseUrl(activeCompany, activeSch);
      const tokenForInv = authStore.getToken();
      const invHeaders: Record<string, string> = {
        Accept: "application/json",
      };
      if (tokenForInv && tokenForInv.trim().length > 0) {
        invHeaders.Authorization = `Bearer ${tokenForInv.trim()}`;
      }

      const invRes = await fetch(
        `${invoiceBaseUrl}/api/Transactions/CheckInvExist/${fCode}/${dealerCode}`,
        {
          method: "GET",
          headers: invHeaders,
        }
      );

      if (!invRes.ok) {
        return revertAndLogout(invoiceErrorMsg);
      }

      const invData = await invRes.json();
      const invResult = extractResultObj<number[]>(invData);

      if (!Array.isArray(invResult)) {
        return revertAndLogout(invoiceErrorMsg);
      }

      const afterInvUserData = authStore.getUserData() ?? {};
      authStore.setUserData({
        ...afterInvUserData,
        FranMkeys: invResult,
      });
    } else {
      const afterInvUserData = authStore.getUserData() ?? {};
      authStore.setUserData({
        ...afterInvUserData,
        FranMkeys: [0, 0, 0, 0, 0, 0],
      });
    }

    await refreshWebSocketConnection();

    const finalState = authStore.getUserData() ?? {};
    const currentRelation: CompanyRelation | null =
      selectedRelation ??
      (finalState.cdRelation && typeof finalState.cdRelation === "object"
        ? (finalState.cdRelation as CompanyRelation)
        : authStore.getSelectedCompany());

    const markedRelation: CompanyRelation | null = currentRelation
      ? { ...currentRelation, selected: true }
      : null;

    if (markedRelation) {
      authStore.setSelectedCompany(markedRelation);
    }

    const updatedList = authStore.getCompanyList().map((item) =>
      markedRelation &&
      "CompanyID" in item &&
      "CompanyID" in markedRelation &&
      item.CompanyID === markedRelation.CompanyID
        ? { ...item, selected: true }
        : item
    );
    if (updatedList.length > 0) {
      authStore.setCompanyList(updatedList);
    }

    authStore.setUserData({
      ...finalState,
      ...(markedRelation ? { cdRelation: markedRelation } : {}),
      IsCompanySelected: true,
    });

    const redirectTo = "/ScheduleSelection";
    navigateToRoute(redirectTo);

    return { success: true, redirectTo };
  } catch {
    return revertAndLogout(errorGettingDataMsg);
  }
}