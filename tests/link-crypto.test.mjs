import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey } from "viem/accounts";
import {
  makeFragment,
  openFragment,
  needsCode,
} from "../apps/web/lib/link-crypto.ts";

const key = generatePrivateKey();
const id = "0x" + "ab".repeat(32);
test("plain link round-trips without a separate code", async () => {
  const link = await makeFragment(key, id, "", false);
  assert.equal(link.fragment, key);
  assert.deepEqual(await openFragment(link.fragment, id), { key, note: "" });
});
test("ordinary link note is encrypted and bound to the payment ID", async () => {
  const note = "Thanks for the illustrations.";
  const link = await makeFragment(key, id, note, false);
  assert.ok(!link.fragment.includes(note));
  assert.deepEqual(await openFragment(link.fragment, id), { key, note });
  await assert.rejects(openFragment(link.fragment, "0x" + "cd".repeat(32)));
});
test("protected link hides key and note and requires a separate random code", async () => {
  const note = "Contributor payment";
  const link = await makeFragment(key, id, note, true);
  assert.ok(needsCode(link.fragment));
  assert.ok(!link.fragment.includes(key));
  assert.ok(!link.fragment.includes(note));
  assert.ok(!link.fragment.includes(link.code));
  assert.equal(link.code.length, 43);
  await assert.rejects(openFragment(link.fragment, id));
  await assert.rejects(openFragment(link.fragment, id, "A".repeat(43)));
  await assert.rejects(
    openFragment(link.fragment, "0x" + "cd".repeat(32), link.code),
  );
  assert.deepEqual(await openFragment(link.fragment, id, link.code), {
    key,
    note,
  });
});
test("protected credentials use fresh authenticated encryption each time", async () => {
  const a = await makeFragment(key, id, "", true),
    b = await makeFragment(key, id, "", true);
  assert.notEqual(a.code, b.code);
  assert.notEqual(a.fragment, b.fragment);
  const pieces = a.fragment.split(".");
  const changed = pieces[2][0] === "A" ? "B" : "A";
  pieces[2] = changed + pieces[2].slice(1);
  await assert.rejects(openFragment(pieces.join("."), id, a.code));
});
