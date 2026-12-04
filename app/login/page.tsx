"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ChangeCompany } from "@/services/dashboardService";
import { authStore, selectionStore, type CompanyRelation } from "@/store/authStore";

function unwrapCompanies(raw: unknown): CompanyRelation[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    const out: CompanyRelation[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      if (Array.isArray(obj.resultObj)) {
        out.push(...(obj.resultObj as CompanyRelation[]));
      } else if (Array.isArray(obj.ResultObj)) {
        out.push(...(obj.ResultObj as CompanyRelation[]));
      } else {
        out.push(item as CompanyRelation);
      }
    }
    return out;
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.resultObj)) return obj.resultObj as CompanyRelation[];
    if (Array.isArray(obj.ResultObj)) return obj.ResultObj as CompanyRelation[];
    return [raw as CompanyRelation];
  }
  return [];
}

function unwrapSingleRelation(raw: unknown): CompanyRelation | null {
  const list = unwrapCompanies(raw);
  return list.length > 0 ? list[0] : null;
}

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setError(null);

    const formData = new FormData(e.currentTarget);
    const email = ((formData.get("email") as string) || "").trim();
    const password = ((formData.get("password") as string) || "").trim();

    const usernameRegex = /^[a-z0-9]+$/;
    if (!usernameRegex.test(email)) {
      setError(
        "UserID must contain only small letters and numbers (no capitals)."
      );
      return;
    }

    const numericRegex = /^[0-9]+$/;
    if (!numericRegex.test(password)) {
      setError("Password must contain numbers only.");
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({ email, password }),
      });

      window.clearTimeout(timeoutId);

      const text = await res.text();
      let data: Record<string, unknown> = {};

      if (text) {
        try {
          data = JSON.parse(text) as Record<string, unknown>;
        } catch {
          data = { error: text };
        }
      }

      if (!res.ok) {
        const errMsg =
          typeof data.error === "string" && data.error
            ? data.error
            : "Login failed";
        setError(errMsg);
        setLoading(false);
        return;
      }

      const companiesList = unwrapCompanies(data.companies);
      const selectedCompanyObj =
        unwrapSingleRelation(data.selectedCompany) ??
        (companiesList.length > 0 ? companiesList[0] : null);

      if (typeof window !== "undefined") {
        try {
          if (typeof data.token === "string" && data.token.length > 0) {
            authStore.setToken(data.token);
          }

          if (companiesList.length > 0) {
            authStore.setCompanyList(companiesList);
          }

          if (selectedCompanyObj) {
            authStore.setSelectedCompany(selectedCompanyObj);
          }

          const existingUserData = authStore.getUserData() ?? {};
          const resolvedCompany =
            data.company && typeof data.company === "object"
              ? data.company
              : selectedCompanyObj ?? existingUserData.company ?? null;

          authStore.setUserData({
            ...existingUserData,
            ...(typeof data.token === "string" ? { token: data.token } : {}),
            ...(data.userId !== undefined ? { userId: data.userId } : {}),
            ...(data.mbm !== undefined ? { Mbm: data.mbm } : {}),
            ...(resolvedCompany ? { company: resolvedCompany } : {}),
            ...(selectedCompanyObj ? { cdRelation: selectedCompanyObj } : {}),
            IsCompanySelected: false,
            IsScheduleSelected: false,
          });
        } catch (storeErr) {
          console.error("authStore sync warning:", storeErr);
        }
      }

      if (selectedCompanyObj) {
        const changeRes = await ChangeCompany(selectedCompanyObj);
        if (changeRes.success) {
          selectionStore.setCompanySelected(true);
          router.replace("/ScheduleSelection");
          return;
        }
      }

      if (companiesList.length > 1) {
        router.replace("/CompanySelection");
        return;
      }

      const nextRoute =
        typeof data.redirectTo === "string" && data.redirectTo.trim().length > 0
          ? data.redirectTo.trim()
          : "/ScheduleSelection";

      router.replace(nextRoute);
    } catch (err: unknown) {
      window.clearTimeout(timeoutId);
      console.error("Login client error after /api/auth/login:", err);

      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Request timed out. Please try again.");
      } else {
        const msg =
          err instanceof Error ? err.message : "Network error occurred";
        setError(msg || "Network error occurred");
      }
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        backgroundColor: "#121212",
        color: "#ffffff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: "400px",
          padding: "24px",
          boxSizing: "border-box",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "44px" }}>
          <Image src="/Logo.png" alt="Logo" width={100} height={160} priority />
        </div>

        {error && (
          <div
            style={{
              padding: "10px",
              marginBottom: "16px",
              backgroundColor: "rgba(239, 68, 68, 0.15)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              borderRadius: "8px",
              color: "#ef4444",
              fontSize: "13px",
              textAlign: "center",
            }}
          >
            {error}
          </div>
        )}

        <div style={{ marginBottom: "16px" }}>
          <input
            type="text"
            name="email"
            required
            placeholder="UserID"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck="false"
            onInput={(e) => {
              const target = e.currentTarget;
              target.value = target.value
                .toLowerCase()
                .replace(/[^a-z0-9]/g, "");
            }}
            style={{
              width: "100%",
              padding: "12px 14px",
              borderRadius: "8px",
              border: "1px solid #2a2a2a",
              backgroundColor: "#1a1a1a",
              color: "#ffffff",
              boxSizing: "border-box",
              textTransform: "lowercase",
            }}
          />
        </div>

        <div style={{ marginBottom: "24px", position: "relative" }}>
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            required
            placeholder="Password"
            inputMode="numeric"
            onInput={(e) => {
              const target = e.currentTarget;
              target.value = target.value.replace(/[^0-9]/g, "");
            }}
            style={{
              width: "100%",
              padding: "12px 14px",
              borderRadius: "8px",
              border: "1px solid #2a2a2a",
              backgroundColor: "#1a1a1a",
              color: "#ffffff",
              boxSizing: "border-box",
            }}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={{
              position: "absolute",
              right: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              color: "#888888",
              cursor: "pointer",
              fontSize: "12px",
            }}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px",
            backgroundColor: "#10b981",
            color: "#ffffff",
            border: "none",
            borderRadius: "8px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          {loading ? "Signing in..." : "Login"}
        </button>
      </form>
    </div>
  );
}