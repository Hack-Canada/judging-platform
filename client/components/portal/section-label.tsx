export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
      {children}
    </h2>
  );
}
