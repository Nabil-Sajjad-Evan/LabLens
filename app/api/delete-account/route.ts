import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Server configuration is incomplete." },
      { status: 500 },
    );
  }

  // Verify the caller strictly from their sign-in token (never trust an ID from the body).
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  let userId: string | null = null;

  if (bearerToken) {
    const tokenClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const {
      data: { user },
      error,
    } = await tokenClient.auth.getUser(bearerToken);

    if (!error && user) {
      userId = user.id;
    }
  } else {
    const cookieStore = await cookies();
    const ssrClient = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Read-only verification in route handler
        },
      },
    });
    const {
      data: { user },
      error,
    } = await ssrClient.auth.getUser();

    if (!error && user) {
      userId = user.id;
    }
  }

  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in again." },
      { status: 401 },
    );
  }

  // Admin client using server-only SUPABASE_SERVICE_ROLE_KEY
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Delete user's reports first (in case foreign keys don't cascade automatically)
  const { error: reportsError } = await adminClient
    .from("reports")
    .delete()
    .eq("user_id", userId);

  if (reportsError) {
    return NextResponse.json(
      { error: "Failed to delete user reports." },
      { status: 500 },
    );
  }

  // Delete the authenticated user record
  const { error: deleteUserError } =
    await adminClient.auth.admin.deleteUser(userId);

  if (deleteUserError) {
    return NextResponse.json(
      { error: "Failed to delete account." },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
