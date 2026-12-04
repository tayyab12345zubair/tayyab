"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChangeCompany, type Company } from "@/services/dashboardService";
import { authStore, type CompanyRelation } from "@/store/authStore";

export interface CompanySelectionProps {
  onCompanyChanged?: (company: Company, relation: CompanyRelation) => void;
}

function formatPakistanClock(now: Date): { date: string; time: string } {
  const date = now.toLocaleDateString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const time = now.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return { date, time };
}

function unwrapCompanyItems(rawInput: unknown): CompanyRelation[] {
  if (!rawInput) return [];

  if (Array.isArray(rawInput)) {
    const flattened: CompanyRelation[] = [];
    for (const entry of rawInput) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      if (Array.isArray(obj.resultObj)) {
        flattened.push(...(obj.resultObj as CompanyRelation[]));
      } else if (Array.isArray(obj.ResultObj)) {
        flattened.push(...(obj.ResultObj as CompanyRelation[]));
      } else {
        flattened.push(entry as CompanyRelation);
      }
    }
    return flattened;
  }

  if (typeof rawInput === "object") {
    const obj = rawInput as Record<string, unknown>;
    if (Array.isArray(obj.resultObj)) {
      return obj.resultObj as CompanyRelation[];
    }
    if (Array.isArray(obj.ResultObj)) {
      return obj.ResultObj as CompanyRelation[];
    }
    return [rawInput as CompanyRelation];
  }

  return [];
}

function getCompanyIdentifier(item: CompanyRelation, index: number): string {
  const raw = item as Record<string, unknown>;
  const idVal =
    raw.companyID ??
    raw.CompanyID ??
    raw.coId ??
    raw.CoId ??
    raw.companyId ??
    raw.ID ??
    raw.id ??
    raw.partyId ??
    raw.PartyId ??
    raw.rCode;

  if (idVal !== undefined && idVal !== null && String(idVal).trim() !== "") {
    return String(idVal).trim();
  }
  return `index-${index}`;
}

export default function CompanySelection({
  onCompanyChanged,
}: CompanySelectionProps) {
  const [companies, setCompanies] = useState<CompanyRelation[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("N/A");
  const autoSelectedRef = useRef<boolean>(false);
  const [clock, setClock] = useState<{ date: string; time: string }>({
    date: "--/--/----",
    time: "--:--:--",
  });

  useEffect(() => {
    setClock(formatPakistanClock(new Date()));
    const timer = setInterval(() => {
      setClock(formatPakistanClock(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const rawList = authStore.getCompanyList();
    const userData = authStore.getUserData() ?? {};
    const selected = authStore.getSelectedCompany();

    const unwrappedList = unwrapCompanyItems(rawList);
    const unwrappedSelected = unwrapCompanyItems(selected);

    const resolvedUser = String(
      userData.UserName ??
        userData.userName ??
        userData.userId ??
        (unwrappedList[0] as Record<string, unknown> | undefined)?.deviceID ??
        ""
    ).trim();
    setUserName(resolvedUser || "N/A");

    if (unwrappedList.length > 0) {
      setCompanies(unwrappedList);
    } else if (unwrappedSelected.length > 0) {
      setCompanies(unwrappedSelected);
    } else {
      setCompanies([]);
    }
  }, []);

  const handleSelectCompany = useCallback(
    async (relation: CompanyRelation, index: number) => {
      const keyId = getCompanyIdentifier(relation, index);
      setErrorMessage(null);
      setLoadingId(keyId);

      try {
        const result = await ChangeCompany(relation);
        if (!result.success || !result.company) {
          setErrorMessage(result.error || "Error in changing company");
          setLoadingId(null);
          return;
        }

        if (onCompanyChanged) {
          onCompanyChanged(result.company, relation);
        } else if (typeof window !== "undefined") {
          window.location.replace("/ScheduleSelection");
        }
      } catch {
        setErrorMessage("Error in changing company");
        setLoadingId(null);
      }
    },
    [onCompanyChanged]
  );

  const handleLogout = useCallback(() => {
    authStore.logoutAndRedirect("Logged out");
  }, []);

  const validCompanies = useMemo(() => {
    return companies.filter((c) => c && typeof c === "object");
  }, [companies]);

  useEffect(() => {
    if (autoSelectedRef.current) return;
    if (validCompanies.length === 1) {
      autoSelectedRef.current = true;
      void handleSelectCompany(validCompanies[0], 0);
    }
  }, [validCompanies, handleSelectCompany]);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#121212",
        color: "#f4f4f5",
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        display: "flex",
        flexDirection: "column",
        margin: 0,
      }}
    >
      <header
        style={{
          width: "100%",
          backgroundColor: "#133827",
          borderBottom: "1px solid rgba(16, 185, 129, 0.25)",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              backgroundColor: "rgba(16, 185, 129, 0.15)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#34d399",
              fontWeight: 700,
              fontSize: "13px",
            }}
          >
            C
          </div>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 600, color: "#ffffff" }}>
              Client Portal
            </div>
            <div style={{ fontSize: "11px", color: "#6ee7b7", fontWeight: 500 }}>
              User: {userName}
            </div>
          </div>
        </div>

        <div style={{ fontSize: "12px", fontWeight: 600, color: "#fcd34d" }}>
          Company Selection
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ textAlign: "right", lineHeight: 1.3 }}>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>
              {clock.date}
            </div>
            <div
              style={{
                fontSize: "11px",
                color: "#22d3ee",
                fontFamily: "monospace",
              }}
            >
              {clock.time}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              backgroundColor: "rgba(239, 68, 68, 0.15)",
              border: "1px solid rgba(239, 68, 68, 0.4)",
              color: "#f87171",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      <div
        style={{
          width: "100%",
          maxWidth: "820px",
          margin: "32px auto",
          padding: "0 16px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <div
          style={{
            backgroundColor: "#232325",
            border: "1px solid #2e2e32",
            borderRadius: "16px",
            padding: "20px",
          }}
        >
          <div style={{ fontSize: "15px", fontWeight: 600, color: "#fff" }}>
            Select Company
          </div>
          <div style={{ fontSize: "12px", color: "#a1a1aa", marginTop: "4px" }}>
            Choose a company to load its updated token, API link, and schedules.
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            style={{
              backgroundColor: "rgba(127, 29, 29, 0.45)",
              border: "1px solid rgba(239, 68, 68, 0.45)",
              color: "#fca5a5",
              fontSize: "13px",
              padding: "12px 16px",
              borderRadius: "12px",
            }}
          >
            {errorMessage}
          </div>
        )}

        {validCompanies.length === 0 ? (
          <div
            style={{
              backgroundColor: "#1a1a1c",
              border: "1px solid #27272a",
              borderRadius: "16px",
              padding: "32px",
              textAlign: "center",
              color: "#a1a1aa",
              fontSize: "13px",
            }}
          >
            No companies found in session. Please log in again.
          </div>
        ) : validCompanies.length === 1 ? (
          <div
            style={{
              backgroundColor: "#1a1a1c",
              border: "1px solid #27272a",
              borderRadius: "16px",
              padding: "32px",
              textAlign: "center",
              color: "#34d399",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Assigned company found. Switching to schedules...
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
              gap: "16px",
            }}
          >
            {validCompanies.map((item, idx) => {
              const raw = item as Record<string, unknown>;
              const keyId = getCompanyIdentifier(item, idx);
              const isBusy = loadingId === keyId;

              const title = String(
                raw.pName ??
                  raw.PName ??
                  raw.coName ??
                  raw.CoName ??
                  raw.partyName ??
                  raw.PartyName ??
                  raw.CompanyName ??
                  raw.name ??
                  "Company"
              );

              const code = String(
                raw.pcode ??
                  raw.Pcode ??
                  raw.rCode ??
                  raw.partyId ??
                  raw.PartyId ??
                  "N/A"
              );

              const city = String(raw.city ?? raw.City ?? "N/A");

              return (
                <button
                  key={`${keyId}-${idx}`}
                  type="button"
                  disabled={loadingId !== null}
                  onClick={() => {
                    if (!isBusy) {
                      void handleSelectCompany(item, idx);
                    }
                  }}
                  style={{
                    textAlign: "left",
                    backgroundColor: "#1a1a1c",
                    border: "1px solid #27272a",
                    borderRadius: "14px",
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: "12px",
                    cursor: "pointer",
                    color: "#f4f4f5",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: "#ffffff",
                      }}
                    >
                      {title}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#a1a1aa",
                        marginTop: "4px",
                      }}
                    >
                      Party / Code:{" "}
                      <span style={{ color: "#e4e4e7" }}>{code}</span>
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#a1a1aa",
                        marginTop: "2px",
                      }}
                    >
                      City: <span style={{ color: "#e4e4e7" }}>{city}</span>
                    </div>
                  </div>

                  <div
                    style={{
                      paddingTop: "10px",
                      borderTop: "1px solid #27272a",
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      fontSize: "12px",
                    }}
                  >
                    <span style={{ color: "#34d399", fontWeight: 600 }}>
                      {isBusy ? "Switching..." : "Select →"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}