import test from "node:test";
import assert from "node:assert/strict";
import { prepareEncryptedTransfer } from "../apps/web/lib/operator-approval.ts";

function steps(overrides = {}) {
  return {
    encrypt: async () => "encrypted-input",
    assertCurrent: () => {},
    chainTimestamp: async () => 1000n,
    approve: async () => {},
    isApproved: async () => true,
    ...overrides,
  };
}

test("encrypts before refreshing an existing operator permission from chain time", async () => {
  const events = [];
  let chainTime = 1000n;
  const existingExpiry = 1005n;
  const encrypted = await prepareEncryptedTransfer(
    steps({
      encrypt: async () => {
        events.push("encrypt");
        // The previous permission was active at the start, but expires
        // while the relayer prepares the encrypted input.
        chainTime = 1020n;
        assert.ok(chainTime > existingExpiry);
        return "encrypted-input";
      },
      chainTimestamp: async () => {
        events.push("chain-time");
        return chainTime;
      },
      approve: async (until) => {
        events.push("fresh-approval");
        assert.equal(until, 1920);
      },
      isApproved: async () => {
        events.push("verify-approval");
        return true;
      },
    }),
  );
  assert.equal(encrypted, "encrypted-input");
  assert.deepEqual(events, [
    "encrypt",
    "chain-time",
    "fresh-approval",
    "verify-approval",
  ]);
});

test("does not return encrypted transfer inputs when approval expired or was revoked", async () => {
  await assert.rejects(
    prepareEncryptedTransfer(steps({ isApproved: async () => false })),
    /approval expired or was revoked/,
  );
});

test("does not request operator access if encryption fails", async () => {
  let requested = false;
  await assert.rejects(
    prepareEncryptedTransfer(
      steps({
        encrypt: async () => {
          throw Error("Encryption unavailable");
        },
        approve: async () => {
          requested = true;
        },
      }),
    ),
    /Encryption unavailable/,
  );
  assert.equal(requested, false);
});

test("stops if the wallet changes during encryption or approval", async () => {
  for (const changeDuring of ["encryption", "approval"]) {
    let current = true;
    let approved = false;
    await assert.rejects(
      prepareEncryptedTransfer(
        steps({
          encrypt: async () => {
            if (changeDuring === "encryption") current = false;
            return "encrypted-input";
          },
          assertCurrent: () => {
            if (!current) throw Error("Wallet changed");
          },
          approve: async () => {
            approved = true;
            if (changeDuring === "approval") current = false;
          },
        }),
      ),
      /Wallet changed/,
    );
    assert.equal(approved, changeDuring === "approval");
  }
});
