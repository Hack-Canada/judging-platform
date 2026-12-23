"use client";

import {
  Check,
  ContactRound,
  FileText,
  Github,
  Lightbulb,
  Link2,
  RefreshCw,
  Rocket,
  Send,
  Users,
  Youtube,
  type LucideIcon,
} from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { GENERAL_TRACK, isGeneralTrack } from "@/lib/general-track";
import { normalizeUrl, withScheme } from "@/lib/submission/urls";

import { submitProject } from "./actions";

type FormValues = {
  projectName: string;
  description: string;
  tagline: string;
  teamMembers: string;
  builtWith: string;
  githubLink: string;
  youtubeLink: string;
  demoLink: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  challengesFaced: string;
  lessonsLearned: string;
  nextSteps: string;
};

type Section = {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
};

const initialValues: FormValues = {
  projectName: "",
  description: "",
  tagline: "",
  teamMembers: "",
  builtWith: "",
  githubLink: "",
  youtubeLink: "",
  demoLink: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  emergencyContactRelationship: "",
  challengesFaced: "",
  lessonsLearned: "",
  nextSteps: "",
};

const sections: Section[] = [
  {
    id: "section-project",
    label: "Tell us about your project",
    shortLabel: "Project",
    description:
      "Give judges the context they need to understand your hack and your team.",
    icon: FileText,
  },
  {
    id: "section-links",
    label: "Links and emergency contact",
    shortLabel: "Links & contact",
    description:
      "Share the project links judges will use and a contact we can reach if needed.",
    icon: Link2,
  },
  {
    id: "section-story",
    label: "Your build story",
    shortLabel: "Build story",
    description:
      "Reflect on the challenges, lessons, and direction behind your project.",
    icon: Lightbulb,
  },
];

const inputClassName =
  "h-12 rounded-xl border-[color:var(--bg-gray-dark)] bg-[var(--bg-light)] px-4 [font-family:var(--font-figtree)] text-[var(--text-body)] shadow-none placeholder:text-[var(--text-tertiary)] focus-visible:border-[var(--brand-primary)] focus-visible:ring-[color:var(--brand-primary)]/20";

const textareaClassName =
  "min-h-32 resize-y rounded-xl border-[color:var(--bg-gray-dark)] bg-[var(--bg-light)] px-4 py-3 [font-family:var(--font-figtree)] text-[var(--text-body)] shadow-none placeholder:text-[var(--text-tertiary)] focus-visible:border-[var(--brand-primary)] focus-visible:ring-[color:var(--brand-primary)]/20";

const cardClassName =
  "hacker-card-enter scroll-mt-4 overflow-hidden rounded-[1.75rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)]";

function RequiredMark() {
  return (
    <>
      <span aria-hidden="true" className="text-[var(--text-primary)]">
        *
      </span>
      <span className="sr-only">required</span>
    </>
  );
}

function OptionalMark() {
  return (
    <span className="ml-1 [font-family:var(--font-jetbrains-mono)] text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
      Optional
    </span>
  );
}

function FormField({
  id,
  label,
  required,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Label
        htmlFor={id}
        className="[font-family:var(--font-figtree)] text-sm font-bold text-[var(--brand-secondary)]"
      >
        {label} {required ? <RequiredMark /> : <OptionalMark />}
      </Label>
      <div className="mt-2">{children}</div>
      {hint ? (
        <p
          id={`${id}-hint`}
          className="mt-2 [font-family:var(--font-figtree)] text-xs leading-5 text-[var(--text-secondary)]"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function FieldIcon({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <Icon
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 z-10 size-4 -translate-y-1/2 text-[var(--text-primary)]"
      />
      {children}
    </div>
  );
}

function TrackPicker({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (track: string) => void;
}) {
  return (
    <fieldset className="md:col-span-2">
      <legend className="[font-family:var(--font-figtree)] text-sm font-bold text-[var(--brand-secondary)]">
        Tracks you&apos;re entering <OptionalMark />
      </legend>
      <p
        id="tracks-hint"
        className="mt-1 [font-family:var(--font-figtree)] text-xs leading-5 text-[var(--text-secondary)]"
      >
        {`Every project is entered in ${GENERAL_TRACK} automatically. Pick any other tracks and sponsor challenges your project fits. There's no limit.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" aria-describedby="tracks-hint">
        <span
          aria-label={`${GENERAL_TRACK}, always included`}
          className="inline-flex min-h-10 cursor-default items-center gap-1.5 rounded-full border border-[var(--brand-secondary)] bg-[var(--brand-secondary)] px-4 py-2 [font-family:var(--font-figtree)] text-sm font-semibold text-white"
        >
          <Check aria-hidden="true" className="size-3.5" />
          {GENERAL_TRACK}
          <span className="text-xs font-medium opacity-75">· always included</span>
        </span>
        {options.map((track) => {
          const on = selected.includes(track);
          return (
            <button
              key={track}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(track)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-2 [font-family:var(--font-figtree)] text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${
                on
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[color:var(--bg-gray-dark)] bg-[var(--bg-light)] text-[var(--brand-secondary)] hover:border-[var(--brand-primary)]"
              }`}
            >
              {on ? <Check aria-hidden="true" className="size-3.5" /> : null}
              {track}
            </button>
          );
        })}
      </div>
      <p className="mt-2 [font-family:var(--font-figtree)] text-xs text-[var(--text-secondary)]" aria-live="polite">
        {selected.length === 0
          ? `${GENERAL_TRACK} only.`
          : `${GENERAL_TRACK} + ${selected.length} selected`}
      </p>
    </fieldset>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      className="h-12 rounded-full bg-[var(--brand-secondary)] px-6 [font-family:var(--font-figtree)] text-sm font-bold text-white shadow-none transition-transform hover:-translate-y-0.5 hover:bg-[var(--brand-secondary)] disabled:translate-y-0"
    >
      {pending ? "Submitting…" : "Submit project"}
      <Send aria-hidden="true" className="size-4" />
    </Button>
  );
}

function SectionCard({
  section,
  index,
  children,
}: {
  section: Section;
  index: number;
  children: ReactNode;
}) {
  const Icon = section.icon;
  return (
    <section
      id={section.id}
      aria-labelledby={`${section.id}-title`}
      className={cardClassName}
      style={{ animationDelay: `${120 + index * 60}ms` }}
    >
      <div className="border-b border-[var(--bg-gray)] px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-primary-light)] text-[var(--text-primary)]">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="[font-family:var(--font-jetbrains-mono)] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Section {index + 1} of {sections.length}
            </p>
            <h2
              id={`${section.id}-title`}
              className="mt-1 [font-family:var(--font-fredoka)] text-2xl font-semibold tracking-[-0.02em] text-[var(--brand-secondary)] sm:text-3xl"
            >
              {section.label}
            </h2>
            <p className="mt-1 max-w-2xl [font-family:var(--font-figtree)] text-sm leading-6 text-[var(--text-secondary)]">
              {section.description}
            </p>
          </div>
        </div>
      </div>
      <div className="px-5 py-6 sm:px-8 sm:py-8">{children}</div>
    </section>
  );
}

export function SubmissionForm({ trackOptions = [] }: { trackOptions?: string[] }) {
  const [selectedTracks, setSelectedTracks] = useState<string[]>([]);
  const [values, setValues] = useState<FormValues>(initialValues);
  const formRef = useRef<HTMLFormElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  function updateValue(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function toggleTrack(track: string) {
    setSelectedTracks((current) =>
      current.includes(track)
        ? current.filter((t) => t !== track)
        : [...current, track],
    );
  }

  // Required fields are checked by the browser before this runs (it scrolls to
  // and flags the first empty one). Links can be typed with or without
  // https://, so they're checked here: only reject things that aren't links.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const urlFields =
      formRef.current?.querySelectorAll<HTMLInputElement>("input[data-url-field]") ?? [];
    for (const field of urlFields) {
      const value = field.value.trim();
      if (value && !normalizeUrl(value)) {
        event.preventDefault();
        field.setCustomValidity("Enter a link like github.com/team/project");
        field.reportValidity();
        field.focus();
        return;
      }
      field.setCustomValidity("");
    }
  }

  function startOver() {
    const hasValues = Object.values(values).some((value) => value.trim());
    if (
      hasValues &&
      !window.confirm("Start over and clear every field in this submission?")
    ) {
      return;
    }

    formRef.current?.reset();
    setValues(initialValues);
    setSelectedTracks([]);
    requestAnimationFrame(() => {
      contentRef.current?.scrollIntoView({ block: "start" });
    });
  }

  const urlInputProps = {
    type: "text",
    inputMode: "url",
    autoComplete: "url",
    autoCapitalize: "none",
    spellCheck: false,
    "data-url-field": true,
  } as const;

  function urlHandlers(field: "githubLink" | "youtubeLink" | "demoLink") {
    return {
      value: values[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        event.target.setCustomValidity("");
        updateValue(field, event.target.value);
      },
      onBlur: (event: React.FocusEvent<HTMLInputElement>) =>
        updateValue(field, withScheme(event.target.value)),
    };
  }

  return (
    <main className="h-full w-full overflow-y-auto overscroll-none bg-[var(--bg-light)] text-[var(--text-body)]">
      <div
        ref={contentRef}
        className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 pb-12 pt-5 sm:gap-6 sm:px-6 sm:py-7 xl:px-8 xl:py-8"
      >
        <header
          className="hacker-card-enter relative overflow-hidden rounded-[1.75rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-5 sm:p-7"
          style={{ animationDelay: "40ms" }}
        >
          <div
            aria-hidden="true"
            className="absolute -right-10 -top-14 size-40 rounded-full border-[22px] border-[color:var(--bg-primary-light)]/65"
          />
          <div className="relative">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
                  Project submission
                </p>
                <h1 className="mt-2 [font-family:var(--font-fredoka)] text-3xl font-semibold tracking-[-0.035em] text-[var(--brand-secondary)] sm:text-4xl">
                  Submit your project
                </h1>
                <p className="mt-2 [font-family:var(--font-figtree)] text-sm leading-6 text-[var(--text-secondary)] sm:text-base">
                  Everything is on this page. Required fields are marked with an
                  asterisk.
                </p>
              </div>

              <button
                type="button"
                onClick={startOver}
                className="inline-flex w-fit items-center gap-2 rounded-full border border-[color:var(--brand-secondary)]/14 bg-[var(--bg-light)] px-4 py-2.5 [font-family:var(--font-figtree)] text-sm font-bold text-[var(--brand-secondary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-primary-light)]"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Start over
              </button>
            </div>

            <nav aria-label="Form sections" className="mt-6">
              <ol className="flex flex-wrap gap-2">
                {sections.map((section, index) => {
                  const Icon = section.icon;
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--bg-gray-dark)]/70 bg-white px-3 py-2 [font-family:var(--font-figtree)] text-xs font-bold text-[var(--brand-secondary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-primary-light)]"
                      >
                        <Icon aria-hidden="true" className="size-3.5 text-[var(--text-primary)]" />
                        {index + 1}. {section.shortLabel}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </header>

        <form
          ref={formRef}
          action={submitProject}
          onSubmit={handleSubmit}
          className="flex flex-col gap-5 sm:gap-6"
        >
          {Object.entries(values).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {selectedTracks.map((track) => (
            <input key={`track-${track}`} type="hidden" name="tracks" value={track} />
          ))}

          <SectionCard section={sections[0]} index={0}>
            <div className="grid gap-6 md:grid-cols-2">
              <FormField
                id="projectName"
                label="Project title"
                required
                className="md:col-span-2"
              >
                <Input
                  id="projectName"
                  required
                  autoFocus
                  value={values.projectName}
                  onChange={(event) => updateValue("projectName", event.target.value)}
                  placeholder="e.g., Campus Compass"
                  className={inputClassName}
                />
              </FormField>

              <FormField
                id="description"
                label="Information about your project"
                required
                hint="Describe the problem, your solution, and the main features your team built."
                className="md:col-span-2"
              >
                <Textarea
                  id="description"
                  required
                  rows={6}
                  aria-describedby="description-hint"
                  value={values.description}
                  onChange={(event) => updateValue("description", event.target.value)}
                  placeholder="Tell us what your project does and why it matters."
                  className={`${textareaClassName} min-h-40`}
                />
              </FormField>

              <FormField id="tagline" label="Elevator pitch" className="md:col-span-2">
                <Input
                  id="tagline"
                  value={values.tagline}
                  onChange={(event) => updateValue("tagline", event.target.value)}
                  placeholder="One memorable sentence about your project."
                  className={inputClassName}
                />
              </FormField>

              <FormField
                id="teamMembers"
                label="Team members"
                required
                hint="Add one person per line."
              >
                <Textarea
                  id="teamMembers"
                  required
                  rows={5}
                  aria-describedby="teamMembers-hint"
                  value={values.teamMembers}
                  onChange={(event) => updateValue("teamMembers", event.target.value)}
                  placeholder={"Linus Gao\nTeammate name"}
                  className={textareaClassName}
                />
              </FormField>

              <FormField
                id="builtWith"
                label="Tech stack"
                required
                hint="Separate tools and technologies with commas."
              >
                <Textarea
                  id="builtWith"
                  required
                  rows={5}
                  aria-describedby="builtWith-hint"
                  value={values.builtWith}
                  onChange={(event) => updateValue("builtWith", event.target.value)}
                  placeholder="Next.js, TypeScript, Neon, Python…"
                  className={textareaClassName}
                />
              </FormField>

              <TrackPicker
                options={trackOptions.filter((t) => !isGeneralTrack(t))}
                selected={selectedTracks}
                onToggle={toggleTrack}
              />
            </div>
          </SectionCard>

          <SectionCard section={sections[1]} index={1}>
            <div className="grid gap-8">
              <section aria-labelledby="links-heading">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--bg-primary-light)] text-[var(--text-primary)]">
                    <Github aria-hidden="true" className="size-4" />
                  </span>
                  <div>
                    <h3
                      id="links-heading"
                      className="[font-family:var(--font-fredoka)] text-xl font-semibold text-[var(--brand-secondary)]"
                    >
                      Project links
                    </h3>
                    <p className="[font-family:var(--font-figtree)] text-xs text-[var(--text-secondary)]">
                      GitHub is required. Add demos if they are ready.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-6 md:grid-cols-2">
                  <FormField id="githubLink" label="GitHub URL" required className="md:col-span-2">
                    <FieldIcon icon={Github}>
                      <Input
                        id="githubLink"
                        required
                        {...urlInputProps}
                        {...urlHandlers("githubLink")}
                        placeholder="github.com/team/project"
                        className={`${inputClassName} pl-11`}
                      />
                    </FieldIcon>
                  </FormField>

                  <FormField id="youtubeLink" label="YouTube demo">
                    <FieldIcon icon={Youtube}>
                      <Input
                        id="youtubeLink"
                        {...urlInputProps}
                        {...urlHandlers("youtubeLink")}
                        placeholder="youtube.com/watch?v=..."
                        className={`${inputClassName} pl-11`}
                      />
                    </FieldIcon>
                  </FormField>

                  <FormField id="demoLink" label="Live demo">
                    <FieldIcon icon={Rocket}>
                      <Input
                        id="demoLink"
                        {...urlInputProps}
                        {...urlHandlers("demoLink")}
                        placeholder="your-project.com"
                        className={`${inputClassName} pl-11`}
                      />
                    </FieldIcon>
                  </FormField>
                </div>
              </section>

              <div className="h-px bg-[var(--bg-gray)]" />

              <section aria-labelledby="contact-heading">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--bg-success-light)] text-[var(--text-success)]">
                    <ContactRound aria-hidden="true" className="size-4" />
                  </span>
                  <div>
                    <h3
                      id="contact-heading"
                      className="[font-family:var(--font-fredoka)] text-xl font-semibold text-[var(--brand-secondary)]"
                    >
                      Emergency contact
                    </h3>
                    <p className="[font-family:var(--font-figtree)] text-xs text-[var(--text-secondary)]">
                      This information is only for event safety.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-6 md:grid-cols-2">
                  <FormField id="emergencyContactName" label="Contact name" required>
                    <Input
                      id="emergencyContactName"
                      required
                      value={values.emergencyContactName}
                      onChange={(event) => updateValue("emergencyContactName", event.target.value)}
                      placeholder="Full name"
                      className={inputClassName}
                    />
                  </FormField>

                  <FormField id="emergencyContactPhone" label="Phone number" required>
                    <Input
                      id="emergencyContactPhone"
                      type="tel"
                      required
                      value={values.emergencyContactPhone}
                      onChange={(event) => updateValue("emergencyContactPhone", event.target.value)}
                      placeholder="(416) 555-0123"
                      className={inputClassName}
                    />
                  </FormField>

                  <FormField
                    id="emergencyContactRelationship"
                    label="Relationship to you"
                    required
                    className="md:col-span-2"
                  >
                    <Input
                      id="emergencyContactRelationship"
                      required
                      value={values.emergencyContactRelationship}
                      onChange={(event) =>
                        updateValue("emergencyContactRelationship", event.target.value)
                      }
                      placeholder="Parent, guardian, sibling, partner…"
                      className={inputClassName}
                    />
                  </FormField>
                </div>
              </section>
            </div>
          </SectionCard>

          <SectionCard section={sections[2]} index={2}>
            <div className="grid gap-6">
              <FormField
                id="challengesFaced"
                label="Challenges you faced"
                hint="Technical roadblocks, product decisions, or teamwork challenges all count."
              >
                <Textarea
                  id="challengesFaced"
                  rows={5}
                  aria-describedby="challengesFaced-hint"
                  value={values.challengesFaced}
                  onChange={(event) => updateValue("challengesFaced", event.target.value)}
                  placeholder="What was the hardest part of building your project?"
                  className={textareaClassName}
                />
              </FormField>

              <FormField id="lessonsLearned" label="What you learned">
                <Textarea
                  id="lessonsLearned"
                  rows={5}
                  value={values.lessonsLearned}
                  onChange={(event) => updateValue("lessonsLearned", event.target.value)}
                  placeholder="Share a new skill, insight, or lesson your team is taking away."
                  className={textareaClassName}
                />
              </FormField>

              <FormField id="nextSteps" label="What’s next">
                <Textarea
                  id="nextSteps"
                  rows={5}
                  value={values.nextSteps}
                  onChange={(event) => updateValue("nextSteps", event.target.value)}
                  placeholder="How would you continue or improve the project after the hackathon?"
                  className={textareaClassName}
                />
              </FormField>
            </div>
          </SectionCard>

          <div
            className={`${cardClassName} flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8`}
            style={{ animationDelay: "300ms" }}
          >
            <Label className="flex cursor-pointer items-start gap-3 [font-family:var(--font-figtree)] text-sm leading-6 text-[var(--text-body)]">
              <input
                type="checkbox"
                name="submissionConfirmed"
                required
                className="mt-1 size-4 shrink-0 accent-[var(--brand-primary)]"
              />
              <span>
                I confirm these details are accurate and the project is ready to
                be reviewed by judges.
              </span>
            </Label>
            <SubmitButton />
          </div>
        </form>

        <div className="flex items-center justify-center gap-2 [font-family:var(--font-figtree)] text-xs text-[var(--text-secondary)]">
          <Users aria-hidden="true" className="size-4 text-[var(--brand-accent)]" />
          Your form stays on this device until you submit or leave the page.
        </div>
      </div>
    </main>
  );
}
