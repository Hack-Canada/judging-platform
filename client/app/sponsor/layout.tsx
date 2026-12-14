import ClickSpark from "@/components/ClickSpark";
import { SponsorSidebar } from "@/app/sponsor/components/sponsor-sidebar";

// Same shell as the hacker and volunteer portals so every portal reads as
// one product; the gold sponsor accent (sidebar, headers, sparks) sets it apart.
export default function SponsorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-dvh w-screen overflow-hidden bg-[var(--bg-light)]">
      <ClickSpark
        sparkColor="#f2b24c"
        sparkSize={9}
        sparkRadius={22}
        sparkCount={8}
        duration={420}
        extraScale={1.1}
      >
        <div className="flex h-dvh w-screen flex-col overflow-hidden lg:flex-row">
          <SponsorSidebar />
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {children}
          </div>
        </div>
      </ClickSpark>
    </div>
  );
}
