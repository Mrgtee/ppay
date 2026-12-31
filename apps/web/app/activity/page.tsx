import ActivityPanel from "../../components/activity-panel";
export const metadata = { title: "Activity" };
export default async function Activity({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string | string[] }>;
}) {
  const { payment } = await searchParams;
  const initialLookup =
    typeof payment === "string" && /^0x[0-9a-fA-F]{64}$/.test(payment)
      ? payment
      : "";
  return <ActivityPanel key={initialLookup} initialLookup={initialLookup} />;
}
