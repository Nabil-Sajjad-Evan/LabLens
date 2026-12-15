// app/reading/AutoAdvance.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { DRAFT_KEY, type ReadReportResponse } from "@/lib/types";
import { clearPendingFile, getPendingFile } from "@/lib/pending-upload";

export default function AutoAdvance() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const file = getPendingFile();
    if (!file) {
      router.replace("/upload");
      return;
    }

    let cancelled = false;

    async function processReport(reportFile: File) {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        const token = session?.access_token;
        if (!token) {
          if (!cancelled) {
            clearPendingFile();
            router.replace("/login");
          }
          return;
        }

        const formData = new FormData();
        formData.append("file", reportFile);

        const res = await fetch("/api/read-report", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });

        let payload: ReadReportResponse | null = null;
        try {
          payload = (await res.json()) as ReadReportResponse;
        } catch {
          payload = null;
        }

        if (cancelled) return;

        if (payload && payload.ok) {
          try {
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload.report));
          } catch {
            setErrorMessage("Could not store your draft report in this browser.");
            clearPendingFile();
            return;
          }
          clearPendingFile();
          router.replace("/check");
          return;
        }

        clearPendingFile();

        if (
          payload &&
          (payload.error === "unreadable" ||
            payload.error === "not_a_lab_report")
        ) {
          router.replace("/unreadable");
          return;
        }

        if (payload && payload.error === "unauthorized") {
          router.replace("/login");
          return;
        }

        setErrorMessage(
          payload?.message ||
            "We could not read your report right now. Please try again."
        );
      } catch {
        if (!cancelled) {
          clearPendingFile();
          setErrorMessage(
            "Connection lost while reading your report. Please try again."
          );
        }
      }
    }

    void processReport(file);

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!errorMessage) return null;

  return (
    <div
      role="alert"
      className="mt-4 rounded-md border-2 border-warn bg-warn-bg p-4 text-ink"
    >
      <p className="text-[1rem] font-bold text-warn">
        Could not read this report
      </p>
      <p className="mt-1 text-[0.9375rem] leading-relaxed">{errorMessage}</p>
      <Link
        href="/upload"
        className="mt-3 inline-flex min-h-11 items-center text-[1rem] font-bold text-brand underline underline-offset-4 hover:opacity-80"
      >
        Back to upload
      </Link>
    </div>
  );
}