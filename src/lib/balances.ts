export type Transfer = { fromUserId: string; toUserId: string; amount: number };

const EPS = 0.005;

export function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Positive = user is owed money; negative = user owes others. */
export function computeNetBalances(input: {
  expenses: { paid_by_user_id: string; amount: number }[];
  shares: { user_id: string; share_amount: number }[];
  settlements: { from_user_id: string; to_user_id: string; amount: number; status: string }[];
}): Map<string, number> {
  const bal = new Map<string, number>();

  const add = (userId: string, delta: number) => {
    bal.set(userId, roundMoney((bal.get(userId) ?? 0) + delta));
  };

  for (const e of input.expenses) {
    add(e.paid_by_user_id, roundMoney(Number(e.amount)));
  }
  for (const s of input.shares) {
    add(s.user_id, -roundMoney(Number(s.share_amount)));
  }
  for (const st of input.settlements) {
    if (st.status !== "completed") continue;
    const amt = roundMoney(Number(st.amount));
    add(st.from_user_id, amt);
    add(st.to_user_id, -amt);
  }

  return bal;
}

/** Greedy simplification of pairwise transfers. */
export function simplifyDebts(balances: Map<string, number>): Transfer[] {
  const m = new Map<string, number>();
  for (const [u, b] of balances) {
    m.set(u, roundMoney(b));
  }

  const out: Transfer[] = [];

  while (true) {
    let minU: string | null = null;
    let minB = 0;
    let maxU: string | null = null;
    let maxB = 0;

    for (const [u, b] of m) {
      if (b < minB - EPS) {
        minB = b;
        minU = u;
      }
      if (b > maxB + EPS) {
        maxB = b;
        maxU = u;
      }
    }

    if (!minU || !maxU || minB >= -EPS || maxB <= EPS) break;

    const pay = roundMoney(Math.min(-minB, maxB));
    if (pay <= EPS) break;

    out.push({ fromUserId: minU, toUserId: maxU, amount: pay });
    m.set(minU, roundMoney((m.get(minU) ?? 0) + pay));
    m.set(maxU, roundMoney((m.get(maxU) ?? 0) - pay));
  }

  return out;
}
