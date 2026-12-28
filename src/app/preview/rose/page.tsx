import { notFound } from "next/navigation";
import { RosePreviewLoader } from "@/components/preview/RosePreviewLoader";

/**
 * Internal inspection page for the rose geometry. It returns 404 in production
 * unless the build sets ENABLE_ROSE_PREVIEW=1.
 */
export default function RosePreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_ROSE_PREVIEW !== "1") {
    notFound();
  }
  return <RosePreviewLoader />;
}
