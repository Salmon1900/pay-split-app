import type { SupabaseClient } from "@supabase/supabase-js";

export type LedgerRow = {
  expenses: { paid_by_user_id: string; amount: number }[];
  shares: { user_id: string; share_amount: number }[];
  settlements: { from_user_id: string; to_user_id: string; amount: number; status: string }[];
};

export async function loadGroupLedger(
  supabase: SupabaseClient,
  groupId: string
): Promise<LedgerRow> {
  const { data: expenses } = await supabase
    .from("expenses")
    .select("paid_by_user_id, amount")
    .eq("group_id", groupId);

  const { data: expenseIds } = await supabase.from("expenses").select("id").eq("group_id", groupId);
  const ids = (expenseIds ?? []).map((r) => r.id as string);

  let shares: { user_id: string; share_amount: number }[] = [];
  if (ids.length > 0) {
    const { data: shareRows } = await supabase
      .from("expense_shares")
      .select("user_id, share_amount")
      .in("expense_id", ids);
    shares =
      shareRows?.map((s) => ({
        user_id: s.user_id as string,
        share_amount: Number(s.share_amount),
      })) ?? [];
  }

  const { data: settlements } = await supabase
    .from("settlements")
    .select("from_user_id, to_user_id, amount, status")
    .eq("group_id", groupId);

  return {
    expenses:
      expenses?.map((x) => ({
        paid_by_user_id: x.paid_by_user_id as string,
        amount: Number(x.amount),
      })) ?? [],
    shares,
    settlements:
      settlements?.map((x) => ({
        from_user_id: x.from_user_id as string,
        to_user_id: x.to_user_id as string,
        amount: Number(x.amount),
        status: x.status as string,
      })) ?? [],
  };
}
