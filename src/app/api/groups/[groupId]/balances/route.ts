import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computeNetBalances, simplifyDebts } from "@/lib/balances";
import { loadGroupLedger } from "@/lib/load-group-ledger";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function resolveGroupId(
  params: { groupId: string } | Promise<{ groupId: string }>
): Promise<string> {
  return (await Promise.resolve(params)).groupId;
}

export async function GET(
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

  const balances: Record<string, number> = {};
  for (const [k, v] of bal) balances[k] = v;

  const suggestedTransfers = simplifyDebts(bal);

  return NextResponse.json({ balances, suggestedTransfers });
}
