"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Pages anyone can open without signing in. Every other page needs a sign-in.
// "/" (the landing page) is open too. To open or lock a page, add or remove it here.
const PUBLIC_PATHS = [
  "/login",
  "/auth", // the Google sign-in return page
  "/check", // sample report flow ("Try a sample report")
  "/reports/latest",
  "/trends",
  "/demo",
  "/preview",
];

function isPublic(pathname: string) {
  if (pathname === "/") return true;
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Wraps the whole app (see app/layout.tsx). A visitor who is not signed in
// and opens a locked page is sent to /login.
export default function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // null = still checking, true = signed in, false = signed out
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(!!session);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const open = isPublic(pathname);

  useEffect(() => {
    if (!open && signedIn === false) router.replace("/login");
  }, [open, signedIn, router]);

  // Locked page: show nothing until we know the visitor is signed in.
  if (!open && signedIn !== true) return null;

  return <>{children}</>;
}
