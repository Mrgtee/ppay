import {
  readPublicSettlements,
  type SettlementFeed,
} from "../../../lib/public-settlements";

export const dynamic = "force-dynamic";

let cached: SettlementFeed | undefined;
let expiresAt = 0;
let pending: Promise<SettlementFeed> | undefined;

export async function GET() {
  if (!cached || Date.now() >= expiresAt) {
    pending ??= readPublicSettlements()
      .catch((): SettlementFeed => ({
        entries: [],
        source: "unavailable",
        latestBlock: null,
        checkedAt: new Date().toISOString(),
      }))
      .then((result) => {
        cached = result;
        expiresAt = Date.now() + 60_000;
        return result;
      })
      .finally(() => {
        pending = undefined;
      });
    await pending;
  }
  return Response.json(cached, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
    },
  });
}
