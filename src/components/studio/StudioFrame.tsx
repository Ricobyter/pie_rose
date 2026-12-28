import { content } from "@/config/content";

/** The shared backdrop and heading of the studio screens. */
export function StudioFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="studio">
      <div aria-hidden="true" className="atmosphere-glow pointer-events-none fixed inset-0" />
      <div className="studio-column">
        <header className="studio-header">
          <p aria-hidden="true" className="studio-mark">
            π
          </p>
          <h1>{content.studio.title}</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
