"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SettleUpButton({ groupId, disabled, disabledReason }: { groupId: string; disabled: boolean; disabledReason?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onClick() {
    setError(null);
    setMessage(null);
    setLoading(true);
    const res = await fetch(`/api/groups/${groupId}/settle`, { method: "POST" });
    const json = (await res.json()) as { error?: string; message?: string; settlements?: unknown[] };
    setLoading(false);
    if (!res.ok) {
      setError(json.error ?? "Settle failed");
      return;
    }
    if (json.message) {
      setMessage(json.message);
    }
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="w-full rounded-md border border-zinc-300 py-2 text-sm font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        {loading ? "Settling…" : "Settle up (internal + BIT stub)"}
      </button>
      {disabled && disabledReason ? <p className="text-xs text-zinc-500">{disabledReason}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
    </div>
  );
}
