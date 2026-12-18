import type { Metadata } from "next";

// A client-facing copy of the Schema Quiz, sent to clients by link. Not linked
// from the site and not indexed. No coaching prompts; answers are emailed to
// the practice mailbox when the client presses Send.
export const metadata: Metadata = {
  title: "Schema Quiz",
  robots: { index: false, follow: false },
};

export default function SchemaQuizLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-cream border-b border-sage-soft">
        <div className="max-w-3xl mx-auto px-5 h-16 flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lumen-brand-files/lumen-logo-main.svg" alt="Lumen Collective" className="h-8 w-auto" />
        </div>
      </header>
      {children}
    </div>
  );
}
