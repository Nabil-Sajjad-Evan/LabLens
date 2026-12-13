"use client";

// app/account/page.tsx
// Screen C13: Account (route: /account)
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Screen from "@/components/Screen";
import { PageTitle } from "@/components/Headings";
import SecondaryButton from "@/components/SecondaryButton";
import TextLink from "@/components/TextLink";
import BottomNav, { type NavTab } from "@/components/BottomNav";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [how, setHow] = useState("");

  // Load the signed-in person's details.
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!u) return;
        setName(typeof u.user_metadata?.full_name === "string" ? u.user_metadata.full_name : "");
        setEmail(u.email ?? "");
        setHow(
          u.app_metadata?.provider === "google" ? "Signed in with Google" : "Signed in with email",
        );
      });
  }, []);

  async function handleSignOut() {
    await createClient().auth.signOut();
    router.replace("/login");
  }

  const initials = (name || email).slice(0, 2).toUpperCase();

  return (
    <Screen showAccount={true}>
      <PageTitle>Account</PageTitle>

      {/* Top divider */}
      <div className="mt-4 border-b-2 border-ink" />

      {/* User profile card */}
      <div className="flex items-center gap-5 border-b border-rule py-6">
        <div className="flex size-16 flex-none items-center justify-center rounded-full bg-tint text-xl font-bold text-brand">
          {initials}
        </div>
        <div>
          <h2 className="text-[1.25rem] font-bold text-ink">{name || email}</h2>
          {name && <p className="mt-0.5 text-[1.0625rem] text-muted">{email}</p>}
          <p className="mt-0.5 text-[1.0625rem] text-muted">{how}</p>
        </div>
      </div>

      {/* Your data section */}
      <section className="mt-6">
        <h2 className="font-serif text-[1.375rem] font-bold text-ink">Your data</h2>
        <p className="mt-2 text-[1.0625rem] leading-relaxed text-ink">
          Your reports are private to your account. You can delete them at any time.
        </p>
      </section>

      {/* Sign out and delete account actions */}
      <div className="mt-8">
        <SecondaryButton onClick={handleSignOut}>Sign out</SecondaryButton>
      </div>

      <div className="mt-2">
        <TextLink href="/" danger>
          Delete my account and all my reports
        </TextLink>
      </div>

      {/* Push nav to bottom */}
      <div className="min-h-12 flex-1" />

      {/* Bottom navigation with no tab active */}
      <div className="-mx-5 -mb-7 mt-auto">
        <BottomNav active={"" as unknown as NavTab} />
      </div>
    </Screen>
  );
}
