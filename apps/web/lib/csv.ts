import { amountUnits } from "./network";
export type PaymentRow = { label: string; amount: string };

/** Small RFC 4180-style parser. Reject malformed input rather than dropping a row. */
export function parsePaymentCsv(text: string): PaymentRow[] {
  if (text.length > 100_000) throw Error("Use a CSV file below 100 KB.");
  const records: string[][] = [];
  let record: string[] = [],
    field = "",
    quoted = false,
    closed = false;
  function nextField() {
    record.push(field);
    field = "";
    closed = false;
  }
  function nextRecord() {
    nextField();
    records.push(record);
    record = [];
  }
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += c;
      continue;
    }
    if (closed && c !== "," && c !== "\r" && c !== "\n")
      throw Error("Unexpected text after a quoted CSV field.");
    if (c === '"') {
      if (field.length) throw Error("Invalid quote in CSV field.");
      quoted = true;
    } else if (c === ",") nextField();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      nextRecord();
    } else field += c;
  }
  if (quoted) throw Error("Unclosed quoted CSV field.");
  if (field.length || record.length || closed) nextRecord();
  const [header, ...rows] = records;
  if (
    !header ||
    header.length !== 2 ||
    header[0].trim().toLowerCase() !== "label" ||
    header[1].trim().toLowerCase() !== "amount"
  )
    throw Error("CSV must start with the two columns label,amount.");
  if (rows.length < 2 || rows.length > 10)
    throw Error("Import between 2 and 10 payment rows.");
  return rows.map((row, i) => {
    if (row.length !== 2)
      throw Error("Row " + (i + 2) + " must have two fields.");
    const [label, amount] = row.map((v) => v.trim());
    if (label.length > 50)
      throw Error("Row " + (i + 2) + " label exceeds 50 characters.");
    try {
      amountUnits(amount);
    } catch {
      throw Error("Row " + (i + 2) + " has an invalid amount.");
    }
    return { label, amount };
  });
}
