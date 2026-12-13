"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

// The top bar: LabLens on the left, the round account button on the right.
// The round button shows the signed-in person's initials (same rule as the Account page).
export default function AppHeader({ showAccount = false }: { showAccount?: boolean }) {
  const [initials, setInitials] = useState("");

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!u) return;
        const name = (u.user_metadata?.full_name as string | undefined) ?? "";
        const email = u.email ?? "";
        setInitials((name || email).slice(0, 2).toUpperCase());
      });
  }, []);

  return (
    <header className="flex h-[3.75rem] flex-none items-center justify-between border-b border-rule px-5">
      <span className="font-serif text-[1.4375rem] font-bold leading-none tracking-tight text-brand">
        LabLens
      </span>
      {showAccount && (
        <Link
          href="/account"
          aria-label="Account"
          className="flex size-10 items-center justify-center rounded-full border-[1.5px] border-rule bg-tint text-[0.9375rem] font-bold text-brand"
        >
          {initials}
        </Link>
      )}
    </header>
  );
}