import ClaimForm from "../../../components/claim-form";
export const metadata = {
  title: "Claim a payment",
  robots: { index: false, follow: false },
};
export default async function Claim({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClaimForm id={id} />;
}
