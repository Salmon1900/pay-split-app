import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computeNetBalances, simplifyDebts } from "@/lib/balances";
import { initiateBitTransferStub } from "@/lib/bit/client";
import { loadGroupLedger } from "@/lib/load-group-ledger";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function resolveGroupId(
  params: { groupId: string } | Promise<{ groupId: string }>
): Promise<string> {
  return (await Promise.resolve(params)).groupId;
}

export async function POST(
  _request: Request,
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

  const { data: member, error: memberError } = await supabase
    .from("group_members")
    .select("group_id")
    .eq("group_id", groupId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError || !member) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ledger = await loadGroupLedger(supabase, groupId);
  const bal = computeNetBalances(ledger);

  const transfers = simplifyDebts(bal);

  if (transfers.length === 0) {
    return NextResponse.json({ settlements: [], message: "Nothing to settle" });
  }

  const currency = "ILS";

  const created: {
    id: string;
    fromUserId: string;
    toUserId: string;
    amount: number;
    bitReference: string;
  }[] = [];

  for (const t of transfers) {
    const bit = await initiateBitTransferStub({
      settlementId: "pending",
      fromUserId: t.fromUserId,
      toUserId: t.toUserId,
      amount: t.amount,
      currency,
    });

    const { data: row, error } = await supabase
      .from("settlements")
      .insert({
        group_id: groupId,
        from_user_id: t.fromUserId,
        to_user_id: t.toUserId,
        amount: t.amount,
        status: "completed",
        bit_reference: bit.reference,
        note: "Internal settle (BIT stub)",
      })
      .select("id")
      .single();

    if (error || !row) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to record settlement", partial: created },
        { status: 500 }
      );
    }

    created.push({
      id: row.id as string,
      fromUserId: t.fromUserId,
      toUserId: t.toUserId,
      amount: t.amount,
      bitReference: bit.reference,
    });
  }

  return NextResponse.json({ settlements: created });
}
