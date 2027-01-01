import { DocsArticle } from "../../components/docs-article";
import { docs } from "../../lib/docs-content";
export const metadata = {
  title: "Documentation",
  description: "Learn how to send and collect confidential payments with Ppay.",
};
export default function DocsHome() {
  return <DocsArticle doc={docs[0]} />;
}
