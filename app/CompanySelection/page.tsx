"use client";

import React from "react";
import { useRouter } from "next/navigation";
import CompanySelection from "@/components/CompanySelection";

export default function CompanySelectionPage() {
  const router = useRouter();

  return (
    <CompanySelection
      onCompanyChanged={() => {
        router.replace("/ScheduleSelection");
      }}
    />
  );
}