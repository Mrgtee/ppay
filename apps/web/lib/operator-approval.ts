// Keep the approval window close to the transfer, rather than the start of
// potentially slow FHE encryption. Chain time is authoritative for ERC-7984.
export const OPERATOR_WINDOW_SECONDS = 900n;

type ApprovalSteps<T> = {
  encrypt: () => Promise<T>;
  assertCurrent: () => void;
  chainTimestamp: () => Promise<bigint>;
  approve: (until: number) => Promise<void>;
  isApproved: () => Promise<boolean>;
};

export async function prepareEncryptedTransfer<T>(steps: ApprovalSteps<T>) {
  const encrypted = await steps.encrypt();
  steps.assertCurrent();
  const until = Number(
    (await steps.chainTimestamp()) + OPERATOR_WINDOW_SECONDS,
  );
  steps.assertCurrent();
  // A true isOperator result does not tell us how much time is left.
  // Refresh even an existing permission, then verify the mined approval.
  await steps.approve(until);
  steps.assertCurrent();
  if (!(await steps.isApproved())) {
    throw Error(
      "The temporary token approval expired or was revoked. Review the transfer and try again.",
    );
  }
  steps.assertCurrent();
  return encrypted;
}
