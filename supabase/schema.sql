-- BidWise database schema for Supabase (PostgreSQL)
-- Run this in the Supabase SQL editor to initialise the database.

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 TEXT UNIQUE NOT NULL,
  hashed_password       TEXT NOT NULL,
  full_name             TEXT DEFAULT '',
  subscription_tier     TEXT DEFAULT 'free' CHECK (subscription_tier IN ('free','starter','pro','agency')),
  stripe_customer_id    TEXT,
  stripe_subscription_id TEXT,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  client_name  TEXT DEFAULT '',
  description  TEXT DEFAULT '',
  trade        TEXT DEFAULT 'hvac' CHECK (trade IN ('hvac','electrical','plumbing','general')),
  status       TEXT DEFAULT 'draft' CHECK (status IN ('draft','processing','complete')),
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);

-- Blueprint pages
CREATE TABLE IF NOT EXISTS public.blueprint_pages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  page_number  INTEGER NOT NULL,
  image_url    TEXT NOT NULL,
  width        INTEGER DEFAULT 0,
  height       INTEGER DEFAULT 0,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blueprint_pages_project ON public.blueprint_pages(project_id);

-- Takeoff results (JSONB for flexibility)
CREATE TABLE IF NOT EXISTS public.takeoff_results (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  detections   JSONB DEFAULT '[]',
  summary      JSONB DEFAULT '[]',
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_takeoff_project ON public.takeoff_results(project_id);

-- Estimates
CREATE TABLE IF NOT EXISTS public.estimates (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  materials         JSONB DEFAULT '[]',
  labor             JSONB DEFAULT '[]',
  material_subtotal NUMERIC(12,2) DEFAULT 0,
  labor_subtotal    NUMERIC(12,2) DEFAULT 0,
  overhead_pct      NUMERIC(5,2) DEFAULT 20,
  overhead_amount   NUMERIC(12,2) DEFAULT 0,
  total             NUMERIC(12,2) DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_estimates_project ON public.estimates(project_id);

-- Proposals
CREATE TABLE IF NOT EXISTS public.proposals (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id    UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  pdf_url       TEXT,
  summary_text  TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_proposals_project ON public.proposals(project_id);

-- Row Level Security (RLS) — each user only sees their own data
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.takeoff_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;

-- NOTE: The backend uses the service role key which bypasses RLS.
-- RLS policies below protect direct Supabase client access.
CREATE POLICY "Users see own projects" ON public.projects
  FOR ALL USING (user_id = auth.uid());
