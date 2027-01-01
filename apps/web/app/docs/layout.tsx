import { DocsNavigation } from "../../components/docs-navigation";
import "./docs.css";

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="docs-shell">
      <DocsNavigation />
      <div className="docs-content">{children}</div>
    </div>
  );
}
