import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function resolveGroupId(
  params: { groupId: string } | Promise<{ groupId: string }>
): Promise<string> {
  return (await Promise.resolve(params)).groupId;
}

export async function POST(
  request: Request,
  context: { params: { groupId: string } | Promise<{ groupId: string }> }
) {
  const groupId = await resolveGroupId(context.params);
  if (!UUID_RE.test(groupId)) {
    return NextResponse.json({ error: "Invalid group id" }, { status: 400 });
  }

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

  const b = body as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title : "";
  const amountRaw = b.amount;
  const participantIds = b.participantIds;
  const expenseDate = typeof b.expenseDate === "string" ? b.expenseDate : null;

  const amount = typeof amountRaw === "number" ? amountRaw : Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return NextResponse.json({ error: "participantIds must be a non-empty array" }, { status: 400 });
  }

  const ids: string[] = [];
  for (const p of participantIds) {
    if (typeof p !== "string" || !UUID_RE.test(p)) {
      return NextResponse.json({ error: "Invalid participant id" }, { status: 400 });
    }
    ids.push(p);
  }

  if (!title.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("create_expense", {
    p_group_id: groupId,
    p_title: title.trim(),
    p_amount: amount,
    p_participant_ids: ids,
    p_expense_date: expenseDate && expenseDate.length > 0 ? expenseDate : null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ expenseId: data as string });
}
