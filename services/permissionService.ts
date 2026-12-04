// services/permissionService.ts
import { BASE_URL } from "@/services/apiService";
import { authStore } from "@/store/authStore";

export interface HardCodedUsers {
  R777Id: number;
  HardCodedSubUsersTable: Map<number, Set<number>>;
}

export interface HardCodedUserPermissions {
  userId: number;
  R777Id: number;
  OnlyAdminUsers: Set<number>;
  OnlySubUsers: Set<number>;
  AllSpecialUsers: Set<number>;
  IsAdminHardCodedUser: boolean;
  IsNotAdminHardCodedUser: boolean;
  IsSpecialUser: boolean;
  IsNotSpecialUser: boolean;
  IsSubUser: boolean;
  IsNotSubUser: boolean;
  IsR777Id: boolean;
}

interface RawHardCodedUsersResponse {
  R777Id?: number;
  HardCodedSubUsersTable?:
    | Record<string | number, number[] | Set<number>>
    | Array<[number, number[] | Set<number>]>
    | Map<number, Set<number> | number[]>;
  ResultObj?: {
    R777Id?: number;
    HardCodedSubUsersTable?:
      | Record<string | number, number[] | Set<number>>
      | Array<[number, number[] | Set<number>]>
      | Map<number, Set<number> | number[]>;
  };
}

// In-memory cache keyed by userId so Map & Set instances stay intact
const hardCodedUsersCache = new Map<number, HardCodedUsers>();

function normalizeSubUsersTable(
  rawTable: RawHardCodedUsersResponse["HardCodedSubUsersTable"]
): Map<number, Set<number>> {
  const map = new Map<number, Set<number>>();
  if (!rawTable) return map;

  const toNumberSet = (val: unknown): Set<number> => {
    if (val instanceof Set) {
      return new Set(Array.from(val).map(Number).filter((n) => !Number.isNaN(n)));
    }
    if (Array.isArray(val)) {
      return new Set(val.map(Number).filter((n) => !Number.isNaN(n)));
    }
    return new Set<number>();
  };

  if (rawTable instanceof Map) {
    rawTable.forEach((subs, adminId) => {
      const numericAdminId = Number(adminId);
      if (!Number.isNaN(numericAdminId)) {
        map.set(numericAdminId, toNumberSet(subs));
      }
    });
    return map;
  }

  if (Array.isArray(rawTable)) {
    for (const [adminId, subs] of rawTable) {
      const numericAdminId = Number(adminId);
      if (!Number.isNaN(numericAdminId)) {
        map.set(numericAdminId, toNumberSet(subs));
      }
    }
    return map;
  }

  if (typeof rawTable === "object") {
    for (const [adminId, subs] of Object.entries(rawTable)) {
      const numericAdminId = Number(adminId);
      if (!Number.isNaN(numericAdminId)) {
        map.set(numericAdminId, toNumberSet(subs));
      }
    }
  }

  return map;
}

export function buildHardCodedUserPermissions(
  hardCodedUsers: HardCodedUsers,
  currentUserId: number
): HardCodedUserPermissions {
  const OnlyAdminUsers = new Set<number>(hardCodedUsers.HardCodedSubUsersTable.keys());
  const OnlySubUsers = new Set<number>(
    [...hardCodedUsers.HardCodedSubUsersTable.values()].flatMap((s) => [...s])
  );
  const AllSpecialUsers = new Set<number>([...OnlyAdminUsers, ...OnlySubUsers]);

  const IsAdminHardCodedUser = OnlyAdminUsers.has(currentUserId);
  const IsNotAdminHardCodedUser = !IsAdminHardCodedUser;

  const IsSpecialUser = AllSpecialUsers.has(currentUserId);
  const IsNotSpecialUser = !IsSpecialUser;

  const IsSubUser = OnlySubUsers.has(currentUserId);
  const IsNotSubUser = !IsSubUser;

  const IsR777Id = hardCodedUsers.R777Id === currentUserId;

  return {
    userId: currentUserId,
    R777Id: hardCodedUsers.R777Id,
    OnlyAdminUsers,
    OnlySubUsers,
    AllSpecialUsers,
    IsAdminHardCodedUser,
    IsNotAdminHardCodedUser,
    IsSpecialUser,
    IsNotSpecialUser,
    IsSubUser,
    IsNotSubUser,
    IsR777Id,
  };
}

export async function getHardCodedUsersForUser(
  currentUserId: number,
  options?: { forceRefresh?: boolean }
): Promise<HardCodedUserPermissions | null> {
  if (!currentUserId && currentUserId !== 0) return null;

  // Agar pehle se values maujood hain tou API call na karein
  if (!options?.forceRefresh && hardCodedUsersCache.has(currentUserId)) {
    const cached = hardCodedUsersCache.get(currentUserId)!;
    return buildHardCodedUserPermissions(cached, currentUserId);
  }

  const token = authStore.getToken();
  const res = await fetch(`${BASE_URL}/api/Permissions/GetHardCodedUsers`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    return null;
  }

  const rawData = (await res.json()) as RawHardCodedUsersResponse;
  const source = rawData?.ResultObj ?? rawData;

  const parsedHardCodedUsers: HardCodedUsers = {
    R777Id: Number(source?.R777Id ?? 0),
    HardCodedSubUsersTable: normalizeSubUsersTable(source?.HardCodedSubUsersTable),
  };

  // Store with userId
  hardCodedUsersCache.set(currentUserId, parsedHardCodedUsers);
  authStore.setHardCodedUsers(currentUserId, parsedHardCodedUsers);

  return buildHardCodedUserPermissions(parsedHardCodedUsers, currentUserId);
}

export function clearHardCodedUsersCache(): void {
  hardCodedUsersCache.clear();
}