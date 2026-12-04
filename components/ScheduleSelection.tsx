"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChangeSchedule,
  GetScheduleList,
  IsOpen,
  type Schedule,
} from "@/services/dashboardService";
import { authStore, selectionStore } from "@/store/authStore";

export interface ScheduleSelectionProps {
  onScheduleChanged?: (schedule: Schedule) => void;
  onlyactive?: boolean;
}

type RawSchedule = Schedule & {
  mkey?: number | string;
  cat?: string;
  date?: string;
  tm?: string;
  id?: number | string;
};

function normalizeRawSchedule(item: RawSchedule): RawSchedule {
  return {
    ...item,
    Mkey: Number(item.Mkey ?? item.mkey ?? 0),
    Cat: String(item.Cat ?? item.cat ?? ""),
    Date: String(item.Date ?? item.date ?? ""),
    Tm: String(item.Tm ?? item.tm ?? ""),
    WebApiI: String(item.WebApiI ?? (item as { webApiI?: string }).webApiI ?? ""),
    Uac: Boolean(item.Uac ?? (item as { uac?: boolean }).uac),
    Completed:
      item.Completed !== undefined
        ? item.Completed
        : (item as { completed?: boolean | null }).completed ?? null,
    Period:
      item.Period !== undefined
        ? item.Period
        : (item as { period?: string | null }).period ?? null,
    ReducedTime:
      item.ReducedTime ?? (item as { reducedTime?: string }).reducedTime,
  };
}

function getScheduleKey(sch: RawSchedule, index: number): string {
  const rawKey = sch.Mkey ?? sch.mkey ?? sch.id;
  if (rawKey !== undefined && rawKey !== null && String(rawKey).trim() !== "") {
    return `${String(rawKey).trim()}-${index}`;
  }
  return `schedule-${index}`;
}

export default function ScheduleSelection({
  onScheduleChanged,
}: ScheduleSelectionProps) {
  const [schedules, setSchedules] = useState<RawSchedule[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectingKey, setSelectingKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const autoRedirectedRef = useRef<boolean>(false);

  const handleSelectSchedule = useCallback(
    async (schedule: RawSchedule, rowKey: string) => {
      setErrorMessage(null);
      setSelectingKey(rowKey);

      const normalizedSchedule = normalizeRawSchedule(schedule);

      try {
        const result = await ChangeSchedule(normalizedSchedule);
        if (!result.success) {
          setErrorMessage(result.error || "Failed to select schedule.");
          setSelectingKey(null);
          return;
        }

        selectionStore.setScheduleSelected(true);
        if (onScheduleChanged) {
          onScheduleChanged(normalizedSchedule);
        } else if (typeof window !== "undefined") {
          window.location.replace("/dashboard");
        }
      } catch {
        setErrorMessage("Failed to select schedule.");
        setSelectingKey(null);
      }
    },
    [onScheduleChanged]
  );

  useEffect(() => {
    let active = true;

    async function loadSchedules() {
      setLoading(true);
      setErrorMessage(null);

      const userData = authStore.getUserData() ?? {};

      try {
        const list = await GetScheduleList(true, false);
        if (!active) return;

        const rawSource =
          Array.isArray(list) && list.length > 0
            ? list
            : Array.isArray(userData.AllSch)
            ? (userData.AllSch as Schedule[])
            : [];

        const normalizedList = rawSource.map((s) =>
          normalizeRawSchedule(s as RawSchedule)
        );
        setSchedules(normalizedList);
      } catch {
        if (active) {
          setErrorMessage("Failed to load schedules.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSchedules();

    return () => {
      active = false;
    };
  }, []);

  const { openSchedules, closedSchedules } = useMemo(() => {
    const sorted = [...schedules].sort((a, b) => {
      const aKey = Number(a.Mkey ?? a.mkey ?? 0);
      const bKey = Number(b.Mkey ?? b.mkey ?? 0);
      return bKey - aKey;
    });

    const openList: RawSchedule[] = [];
    const closedList: RawSchedule[] = [];

    for (const item of sorted) {
      if (IsOpen(item)) {
        openList.push(item);
      } else {
        closedList.push(item);
      }
    }

    return { openSchedules: openList, closedSchedules: closedList };
  }, [schedules]);

  useEffect(() => {
    if (loading || autoRedirectedRef.current) return;
    if (openSchedules.length === 1) {
      autoRedirectedRef.current = true;
      const singleOpen = openSchedules[0];
      const key = getScheduleKey(singleOpen, 0);
      void handleSelectSchedule(singleOpen, key);
    }
  }, [loading, openSchedules, handleSelectSchedule]);

  const handleLogout = useCallback(() => {
    authStore.logoutAndRedirect("Logged out");
  }, []);

  const closedSummaryText = useMemo(() => {
    if (closedSchedules.length === 0) return "None";
    return closedSchedules
      .map((c) => {
        const label = c.Cat || c.Date || "Schedule";
        return c.Tm ? `${label} (${c.Tm})` : label;
      })
      .join(", ");
  }, [closedSchedules]);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#121212",
        color: "#f4f4f5",
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        margin: 0,
      }}
    >
      {/* Top-right Logout Sign Only */}
      <div
        style={{
          position: "fixed",
          top: "14px",
          right: "16px",
          zIndex: 50,
        }}
      >
        <button
          type="button"
          onClick={handleLogout}
          title="Logout"
          aria-label="Logout"
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            backgroundColor: "rgba(239, 68, 68, 0.16)",
            border: "1px solid rgba(239, 68, 68, 0.4)",
            color: "#f87171",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: "860px",
          margin: "56px auto 32px",
          padding: "0 16px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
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

        {loading ? (
          <div
            style={{
              backgroundColor: "#1a1a1c",
              border: "1px solid #27272a",
              borderRadius: "14px",
              padding: "28px",
              textAlign: "center",
              color: "#a1a1aa",
              fontSize: "13px",
            }}
          >
            Loading schedules...
          </div>
        ) : openSchedules.length === 1 ? (
          <div
            style={{
              backgroundColor: "#1a1a1c",
              border: "1px solid #27272a",
              borderRadius: "14px",
              padding: "28px",
              textAlign: "center",
              color: "#34d399",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Active schedule ({openSchedules[0].Cat || openSchedules[0].Date || "Open"}) found. Redirecting to dashboard...
          </div>
        ) : openSchedules.length === 0 ? (
          <div
            style={{
              backgroundColor: "#1a1a1c",
              border: "1px solid #27272a",
              borderRadius: "14px",
              padding: "28px",
              textAlign: "center",
              color: "#a1a1aa",
              fontSize: "13px",
            }}
          >
            No open schedules available right now.
          </div>
        ) : (
          <>
            <div style={{ fontSize: "14px", fontWeight: 600, color: "#e4e4e7" }}>
              Select an Open Schedule ({openSchedules.length} active)
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                gap: "14px",
              }}
            >
              {openSchedules.map((sch, idx) => {
                const rowKey = getScheduleKey(sch, idx);
                const resolvedCat = sch.Cat || sch.Date || "Schedule";
                const resolvedDate = sch.Date || "-";
                const resolvedTm = sch.Tm || "";
                const isBusy = selectingKey === rowKey;

                return (
                  <button
                    key={rowKey}
                    type="button"
                    disabled={selectingKey !== null}
                    onClick={() => {
                      if (!isBusy) {
                        void handleSelectSchedule(sch, rowKey);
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
                      gap: "10px",
                      cursor: "pointer",
                      color: "#f4f4f5",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "14px",
                            fontWeight: 700,
                            color: "#ffffff",
                          }}
                        >
                          {resolvedCat}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#34d399",
                          }}
                        >
                          Open
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#a1a1aa",
                          marginTop: "6px",
                        }}
                      >
                        Date: {resolvedDate} {resolvedTm ? `| ${resolvedTm}` : ""}
                      </div>
                    </div>

                    <div
                      style={{
                        paddingTop: "8px",
                        borderTop: "1px solid #27272a",
                        display: "flex",
                        justifyContent: "flex-end",
                        fontSize: "12px",
                      }}
                    >
                      <span style={{ color: "#34d399", fontWeight: 600 }}>
                        {isBusy ? "Opening..." : "Select →"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Closed Sessions Summary in Brackets */}
        <div
          style={{
            fontSize: "12px",
            color: "#a1a1aa",
            marginTop: "6px",
          }}
        >
          Closed Sessions: ({closedSummaryText})
        </div>
      </div>
    </div>
  );
}