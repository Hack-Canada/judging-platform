import ClickSpark from "@/components/ClickSpark";
import { VolunteerSidebar } from "@/app/volunteer/components/volunteer-sidebar";

// Same shell as the hacker portal (app/hacker/layout.tsx) so both portals
// read as one product.
export default function VolunteerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-dvh w-screen overflow-hidden bg-[var(--bg-light)]">
      <ClickSpark
        sparkColor="#4da3ff"
        sparkSize={9}
        sparkRadius={22}
        sparkCount={8}
        duration={420}
        extraScale={1.1}
      >
        <div className="flex h-dvh w-screen flex-col overflow-hidden lg:flex-row">
          <VolunteerSidebar />
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {children}
          </div>
        </div>
      </ClickSpark>
    </div>
  );
}
