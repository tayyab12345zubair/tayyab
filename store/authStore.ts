// store/authStore.ts

export interface CompanyRelation {
  pcode?: string;
  enabled?: boolean;
  rCode?: string;
  City?: string;
  UName?: string;
  PName?: string;
  Limit?: number;
  Active?: boolean;
  selected?: boolean;
  [key: string]: unknown;
}

export interface HardCodedUsersRecord {
  R777Id: number;
  HardCodedSubUsersTable: Map<number, Set<number>>;
}

export interface SelectionFlags {
  IsCompanySelected: boolean;
  IsScheduleSelected: boolean;
}

export const sessionStorageKeys = {
  token: "auth_token",
  userData: "user_data",
  selectedCompany: "selected_company",
  companyList: "company_list",
  authError: "auth_error",
  hardCodedUsersByUser: "hard_coded_users_by_user",
};

function expireSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = "app_session=; path=/; max-age=0; SameSite=Lax";
  document.cookie =
    "app_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
}

export const authStore = {
  getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(sessionStorageKeys.token);
  },

  setToken(token: string | null): void {
    if (typeof window === "undefined") return;
    if (token) {
      localStorage.setItem(sessionStorageKeys.token, token);
    } else {
      localStorage.removeItem(sessionStorageKeys.token);
    }
  },

  getUserData(): Record<string, unknown> | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(sessionStorageKeys.userData);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  },

  setUserData(data: Record<string, unknown>): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(sessionStorageKeys.userData, JSON.stringify(data));
  },

  getSelectedCompany(): CompanyRelation | null {
    if (typeof window === "undefined") return null;
    const data = localStorage.getItem(sessionStorageKeys.selectedCompany);
    return data ? (JSON.parse(data) as CompanyRelation) : null;
  },

  setSelectedCompany(company: CompanyRelation): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(
      sessionStorageKeys.selectedCompany,
      JSON.stringify(company)
    );
  },

  getCompanyList(): CompanyRelation[] {
    if (typeof window === "undefined") return [];
    const raw = localStorage.getItem(sessionStorageKeys.companyList);
    return raw ? (JSON.parse(raw) as CompanyRelation[]) : [];
  },

  setCompanyList(list: CompanyRelation[]): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(sessionStorageKeys.companyList, JSON.stringify(list));
  },

  setHardCodedUsers(userId: number, data: HardCodedUsersRecord): void {
    if (typeof window === "undefined") return;
    const existingRaw = localStorage.getItem(
      sessionStorageKeys.hardCodedUsersByUser
    );
    const existing = existingRaw
      ? (JSON.parse(existingRaw) as Record<string, unknown>)
      : {};

    const serializedTable: Record<string, number[]> = {};
    data.HardCodedSubUsersTable.forEach((subSet, adminId) => {
      serializedTable[String(adminId)] = Array.from(subSet);
    });

    existing[String(userId)] = {
      R777Id: data.R777Id,
      HardCodedSubUsersTable: serializedTable,
    };

    localStorage.setItem(
      sessionStorageKeys.hardCodedUsersByUser,
      JSON.stringify(existing)
    );
  },

  getHardCodedUsers(userId: number): HardCodedUsersRecord | null {
    if (typeof window === "undefined") return null;
    const existingRaw = localStorage.getItem(
      sessionStorageKeys.hardCodedUsersByUser
    );
    if (!existingRaw) return null;

    const existing = JSON.parse(existingRaw) as Record<
      string,
      | { R777Id?: number; HardCodedSubUsersTable?: Record<string, number[]> }
      | undefined
    >;
    const record = existing[String(userId)];
    if (!record) return null;

    const map = new Map<number, Set<number>>();
    if (record.HardCodedSubUsersTable) {
      for (const [adminId, subs] of Object.entries(record.HardCodedSubUsersTable)) {
        map.set(
          Number(adminId),
          new Set<number>(Array.isArray(subs) ? subs.map(Number) : [])
        );
      }
    }

    return {
      R777Id: Number(record.R777Id ?? 0),
      HardCodedSubUsersTable: map,
    };
  },

  clearSession(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(sessionStorageKeys.token);
    localStorage.removeItem(sessionStorageKeys.userData);
    localStorage.removeItem(sessionStorageKeys.selectedCompany);
    localStorage.removeItem(sessionStorageKeys.companyList);
    localStorage.removeItem(sessionStorageKeys.hardCodedUsersByUser);
    expireSessionCookie();
  },

  logoutAndRedirect(errorMessage: string): void {
    if (typeof window === "undefined") return;
    sessionStorage.setItem(sessionStorageKeys.authError, errorMessage);
    this.clearSession();

    const target = `/login?error=${encodeURIComponent(errorMessage)}`;

    void fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    })
      .catch(() => {
        // Fallback redirect even if logout endpoint fails
      })
      .finally(() => {
        window.location.replace(target);
      });
  },
};

export const selectionStore = {
  ensureFlags(): SelectionFlags {
    const userData = authStore.getUserData() ?? {};
    const selectedCompany = authStore.getSelectedCompany();

    const hasCompany =
      typeof userData.IsCompanySelected === "boolean"
        ? userData.IsCompanySelected
        : Boolean(
            userData.company ||
              selectedCompany?.selected === true ||
              (userData.cdRelation &&
                typeof userData.cdRelation === "object" &&
                (userData.cdRelation as { selected?: boolean }).selected === true)
          );

    const hasSchedule =
      typeof userData.IsScheduleSelected === "boolean"
        ? userData.IsScheduleSelected
        : Boolean(userData.Sch && typeof userData.Sch === "object");

    const flags: SelectionFlags = {
      IsCompanySelected: hasCompany,
      IsScheduleSelected: hasSchedule,
    };

    authStore.setUserData({
      ...userData,
      IsCompanySelected: flags.IsCompanySelected,
      IsScheduleSelected: flags.IsScheduleSelected,
    });

    return flags;
  },

  setCompanySelected(value: boolean): void {
    const userData = authStore.getUserData() ?? {};
    authStore.setUserData({
      ...userData,
      IsCompanySelected: value,
    });
  },

  setScheduleSelected(value: boolean): void {
    const userData = authStore.getUserData() ?? {};
    authStore.setUserData({
      ...userData,
      IsScheduleSelected: value,
    });
  },

  getRedirectTarget(): string | null {
    const flags = this.ensureFlags();
    if (!flags.IsCompanySelected) {
      return "/CompanySelection";
    }
    if (!flags.IsScheduleSelected) {
      return "/ScheduleSelection";
    }
    return null;
  },
};