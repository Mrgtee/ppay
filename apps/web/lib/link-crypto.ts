import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";

const enc = new TextEncoder(),
  dec = new TextDecoder();
function toBase64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function fromBase64(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw Error("Invalid link encoding.");
  return Uint8Array.from(
    atob(
      value
        .replaceAll("-", "+")
        .replaceAll("_", "/")
        .padEnd(Math.ceil(value.length / 4) * 4, "="),
    ),
    (x) => x.charCodeAt(0),
  );
}
function random() {
  return crypto.getRandomValues(new Uint8Array(32));
}
async function aes(raw: Uint8Array<ArrayBuffer>) {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
function aad(id: string, version: string) {
  return enc.encode("ppay:" + version + ":" + id.toLowerCase());
}
async function encrypt(
  raw: Uint8Array<ArrayBuffer>,
  id: string,
  version: string,
  payload: string,
) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad(id, version) },
    await aes(raw),
    enc.encode(payload),
  );
  return toBase64(iv) + "." + toBase64(new Uint8Array(cipher));
}
async function decrypt(
  raw: Uint8Array<ArrayBuffer>,
  id: string,
  version: string,
  iv: string,
  cipher: string,
) {
  const nonce = fromBase64(iv);
  if (nonce.byteLength !== 12 || cipher.length > 2500)
    throw Error("Invalid encrypted link.");
  return dec.decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: nonce, additionalData: aad(id, version) },
      await aes(raw),
      fromBase64(cipher),
    ),
  );
}
async function noteKey(key: Hex) {
  return new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      enc.encode("ppay-note-v1:" + key.toLowerCase()),
    ),
  );
}
function validKey(key: unknown): Hex {
  if (typeof key !== "string" || !/^0x[0-9a-f]{64}$/i.test(key))
    throw Error("Invalid payment credential.");
  privateKeyToAccount(key as Hex);
  return key as Hex;
}
function validNote(note: unknown) {
  if (typeof note !== "string" || note.length > 280)
    throw Error("Invalid payment note.");
  return note;
}
export async function makeFragment(
  key: Hex,
  id: Hex,
  note: string,
  protectedLink: boolean,
) {
  validKey(key);
  validNote(note);
  if (protectedLink) {
    const unlock = random();
    return {
      fragment:
        "p1." +
        (await encrypt(unlock, id, "p1", JSON.stringify({ key, note }))),
      code: toBase64(unlock),
    };
  }
  if (note)
    return {
      fragment:
        "n1." + key + "." + (await encrypt(await noteKey(key), id, "n1", note)),
      code: undefined,
    };
  return { fragment: key, code: undefined };
}
export function needsCode(fragment: string) {
  return fragment.startsWith("p1.");
}
export async function openFragment(fragment: string, id: Hex, code?: string) {
  if (fragment.length > 3000) throw Error("Payment credential too long.");
  if (needsCode(fragment)) {
    if (!code || !/^[A-Za-z0-9_-]{43}$/.test(code.trim()))
      throw Error("Enter the full unlock code supplied by the sender.");
    const parts = fragment.split(".");
    if (parts.length !== 3) throw Error("Invalid protected link.");
    try {
      const payload = JSON.parse(
        await decrypt(fromBase64(code.trim()), id, "p1", parts[1], parts[2]),
      );
      return { key: validKey(payload.key), note: validNote(payload.note) };
    } catch {
      throw Error("The unlock code does not match this link.");
    }
  }
  if (fragment.startsWith("n1.")) {
    const parts = fragment.split(".");
    if (parts.length !== 4) throw Error("Invalid payment note.");
    const key = validKey(parts[1]);
    return {
      key,
      note: validNote(
        await decrypt(await noteKey(key), id, "n1", parts[2], parts[3]),
      ),
    };
  }
  return { key: validKey(fragment), note: "" };
}
