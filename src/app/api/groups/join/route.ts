import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code =
    typeof body === "object" && body && "code" in body ? String((body as { code: unknown }).code) : "";
  if (!code.trim()) {
    return NextResponse.json({ error: "Invite code is required" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("join_group", { p_code: code.trim() });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ groupId: data as string });
}
