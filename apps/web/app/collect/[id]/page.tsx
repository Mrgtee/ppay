import CollectionDetail from "../../../components/collection-detail";
export const metadata = { title: "Collection" };
export default async function Collection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CollectionDetail id={id} />;
}
