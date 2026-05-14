export type BitStubResult = {
  provider: "bit";
  status: "not_configured";
  reference: string;
};

/**
 * Placeholder for Bank Hapoalim Bit integration.
 * Replace implementation once API credentials and endpoints are available.
 */
export async function initiateBitTransferStub(params: {
  settlementId: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  currency: string;
}): Promise<BitStubResult> {
  const reference = `stub_${crypto.randomUUID()}`;
  void params;
  return { provider: "bit", status: "not_configured", reference };
}
