"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Screen from "@/components/Screen";
import { PageTitle } from "@/components/Headings";
import { createClient } from "@/lib/supabase/client";

// Google sends the person back here (route: /auth/callback).
// Creating the Supabase client finishes the sign-in, then we go to Upload.
export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data, error }) => {
      if (error || !data.session) {
        setMessage(error?.message ?? "Sign-in did not finish. Please try again.");
        return;
      }
      router.replace("/upload");
    });
  }, [router]);

  return (
    <Screen>
      <PageTitle>Signing you in...</PageTitle>
      {message && (
        <>
          <p role="alert" className="mt-3 text-[1.0625rem] font-bold text-urgent">
            {message}
          </p>
          <a href="/login" className="mt-4 block text-lg font-bold text-brand underline">
            Back to sign in
          </a>
        </>
      )}
    </Screen>
  );
}