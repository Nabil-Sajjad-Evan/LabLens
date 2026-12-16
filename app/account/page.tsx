"use client";

// app/account/page.tsx
// Screen C13: Account (route: /account)
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Screen from "@/components/Screen";
import { PageTitle } from "@/components/Headings";
import SecondaryButton from "@/components/SecondaryButton";
import BottomNav, { type NavTab } from "@/components/BottomNav";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [how, setHow] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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

  async function handleDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const response = await fetch("/api/delete-account", {
        method: "POST",
        headers,
      });

      const body = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setDeleteError(body.error || "Could not delete your account. Please try again.");
        setDeleting(false);
        return;
      }

      await supabase.auth.signOut();
      router.replace("/login");
    } catch {
      setDeleteError("Network error while deleting your account. Please try again.");
      setDeleting(false);
    }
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
        <SecondaryButton onClick={handleSignOut} disabled={deleting}>
          Sign out
        </SecondaryButton>
      </div>

      <div className="mt-2">
        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setConfirmingDelete(true);
            }}
            className="flex min-h-14 items-center text-left text-[1.0625rem] font-bold text-urgent underline underline-offset-4"
          >
            Delete my account and all my reports
          </button>
        ) : (
          <div className="mt-3 rounded-xl border border-urgent/30 bg-urgent/5 p-4">
            <p className="text-[1.0625rem] font-bold text-ink">Are you sure?</p>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">
              This will permanently delete your account and all saved lab reports. This action cannot be undone.
            </p>
            {deleteError && (
              <p className="mt-2 text-[0.9375rem] font-semibold text-urgent">{deleteError}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="min-h-12 rounded-lg bg-urgent px-4 py-2 text-[1rem] font-bold text-white disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Yes, delete my account"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingDelete(false);
                  setDeleteError(null);
                }}
                disabled={deleting}
                className="min-h-12 px-2 text-[1rem] font-bold text-muted underline underline-offset-4 disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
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
