CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_name text NOT NULL,
  tracks text[] NOT NULL DEFAULT ARRAY[]::text[],
  submitter_name text,
  submitter_email text,
  members text[] NOT NULL DEFAULT ARRAY[]::text[],
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_project_name_idx
  ON public.projects (project_name);

CREATE INDEX IF NOT EXISTS projects_submitted_at_idx
  ON public.projects (submitted_at DESC NULLS LAST);

-- Room / table where the project is set up for judging. Set by admins from
-- Admin → Submissions; shown on the judge desk and the sponsor pick list.
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS room text;

-- Columns written by the hacker submission form (app/hacker/submission/actions.ts).
-- Applied once here instead of on every submission: ALTER TABLE takes an
-- exclusive lock on `projects`, which stalled every reader during a rush.
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS elevator_pitch text,
  ADD COLUMN IF NOT EXISTS full_description text,
  ADD COLUMN IF NOT EXISTS built_with text,
  ADD COLUMN IF NOT EXISTS git_repo text,
  ADD COLUMN IF NOT EXISTS live_post_demo text,
  ADD COLUMN IF NOT EXISTS youtube_demo text,
  ADD COLUMN IF NOT EXISTS challenges_faced text,
  ADD COLUMN IF NOT EXISTS lessons_learned text,
  ADD COLUMN IF NOT EXISTS next_steps text;

CREATE TABLE IF NOT EXISTS public.project_emergency_contacts (
  project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  contact_name text NOT NULL,
  contact_phone text NOT NULL,
  relationship text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
