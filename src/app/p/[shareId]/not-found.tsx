import Link from "next/link";
import { content } from "@/config/content";

export default function NotFound() {
  return (
    <main className="share-message">
      <p aria-hidden="true" className="studio-mark">
        π
      </p>
      <h1>{content.share.missing}</h1>
      <Link href="/" className="studio-link">
        {content.share.original}
      </Link>
    </main>
  );
}
