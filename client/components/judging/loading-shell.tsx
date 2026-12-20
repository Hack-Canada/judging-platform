export function LoadingShell() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label="Loading judge desk">
      <div className="border-b border-[color:var(--bg-gray-dark)]/60 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between">
          <div className="h-9 w-48 animate-pulse rounded-lg bg-[var(--bg-gray)]" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-[var(--bg-gray)]" />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-5 p-4 sm:p-6 lg:grid-cols-[320px_1fr]">
        <div className="hidden space-y-2 lg:block">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-[var(--bg-gray)]" />
          ))}
        </div>
        <div className="space-y-4">
          <div className="h-56 animate-pulse rounded-[1.5rem] bg-[var(--bg-gray)]" />
          <div className="h-40 animate-pulse rounded-[1.5rem] bg-[var(--bg-gray)]" />
        </div>
      </div>
    </div>
  );
}
