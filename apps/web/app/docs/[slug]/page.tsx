import { notFound } from "next/navigation";
import { DocsArticle } from "../../../components/docs-article";
import { docs } from "../../../lib/docs-content";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const doc = docs.find((d) => d.slug === slug);
  return doc
    ? { title: doc.title + " | Documentation", description: doc.description }
    : { title: "Documentation" };
}
export default async function DocsPage({ params }: Props) {
  const { slug } = await params;
  const doc = docs.find((d) => d.slug === slug);
  if (!doc || !slug) notFound();
  return <DocsArticle doc={doc} />;
}
