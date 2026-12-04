"use client";

import { useRouter } from "next/navigation";
import ScheduleSelection from "@/components/ScheduleSelection";

export default function ScheduleSelectionPage() {
  const router = useRouter();

  return (
    <ScheduleSelection
      onlyactive={false}
      onScheduleChanged={() => {
        router.replace("/dashboard");
      }}
    />
  );
}