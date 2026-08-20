import { BookOpen } from "lucide-react";
import { StubPage } from "@/components/stub-page";

export const metadata = { title: "Docs" };

export default function DocsPage() {
  return (
    <StubPage
      icon={BookOpen}
      title="Documentation"
      description="API reference and integration guides for sendrplus-api will live here."
      note="Route stub for Day 1 (sendrplus-web-MILESTONE.md) — docs content is out of scope for this milestone."
    />
  );
}
