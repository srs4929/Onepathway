-- Additive migration. Apply using Supabase SQL Editor after reviewing your schema.
-- Uses the existing student UUID; no public client access or new authentication.
create table if not exists public.opportunity_finder_state (
    student_id uuid primary key references public.student_profiles(id) on delete cascade,
    data jsonb not null default '{"recommendations": [], "saved": [], "dismissed": []}'::jsonb,
    constraint opportunity_finder_state_object check (jsonb_typeof(data) = 'object')
);
alter table public.opportunity_finder_state enable row level security;
revoke all on public.opportunity_finder_state from anon, authenticated;
grant select, insert, update, delete on public.opportunity_finder_state to service_role;
