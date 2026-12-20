import ClickSpark from "@/components/ClickSpark";

import { getHackerPortalSettingsSafe } from "@/lib/portal-settings";

import { SideBar } from "./SideBar";

// The Submission tab follows an organizer toggle, so render per request.
export const dynamic = "force-dynamic";

export default async function HackerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { submissionsOpen } = await getHackerPortalSettingsSafe();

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
          <SideBar showSubmission={submissionsOpen} />
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {children}
          </div>
        </div>
      </ClickSpark>
    </div>
  );
}
