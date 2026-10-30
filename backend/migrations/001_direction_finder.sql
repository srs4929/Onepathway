-- Additive only: retain original profile columns and all student records.
-- Stores Direction Finder answers and the latest validated recommendation snapshot.
alter table public.student_profiles add column if not exists finder_data jsonb;
