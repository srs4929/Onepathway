-- Additive shared catalog. The existing opportunities table is student-linked and
-- retains its earlier time/commitment data. No existing records are rewritten.
begin;
create table if not exists public.verified_opportunities (
    id uuid primary key,
    record jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint verified_opportunity_record_id check (record->>'id' = id::text),
    constraint verified_opportunity_record_object check (jsonb_typeof(record) = 'object')
);
create table if not exists public.student_opportunity_decisions (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.student_profiles(id),
    opportunity_id uuid not null references public.verified_opportunities(id),
    decision text not null check (decision in ('considered','interested','declined')),
    note text not null default '' check (char_length(note) <= 1000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(student_id, opportunity_id)
);
create index if not exists student_opportunity_decisions_student_updated
    on public.student_opportunity_decisions(student_id, updated_at desc);
alter table public.verified_opportunities enable row level security;
alter table public.student_opportunity_decisions enable row level security;
revoke all on public.verified_opportunities, public.student_opportunity_decisions from anon, authenticated;
grant all on public.verified_opportunities, public.student_opportunity_decisions to service_role;

create or replace function public.onepath_save_opportunity_decision(
 p_student_id uuid, p_opportunity_id uuid, p_decision text, p_note text default ''
) returns public.student_opportunity_decisions
language plpgsql security invoker set search_path = public as $$
declare result public.student_opportunity_decisions;
begin
 if p_decision not in ('considered','interested','declined') or p_decision is null then
   raise exception 'Invalid decision';
 end if;
 if not exists (select 1 from public.student_profiles where id=p_student_id) then
   raise exception 'Student not found';
 end if;
 if not exists (select 1 from public.verified_opportunities
   where id=p_opportunity_id and record->>'verification_status'='verified'
   and record->>'status' in ('open','upcoming')
   and (record->>'last_verified_on')::date <= (now() at time zone 'Asia/Dhaka')::date
   and (record->>'verification_valid_until')::date >= (now() at time zone 'Asia/Dhaka')::date
   and ((record->>'deadline_at') is null or (record->>'deadline_at')::timestamptz > now())
   and ((record->>'end_date') is null or (record->>'end_date')::date >= (now() at time zone 'Asia/Dhaka')::date)) then
   raise exception 'Opportunity no longer available';
 end if;
 insert into public.student_opportunity_decisions(student_id,opportunity_id,decision,note)
 values(p_student_id,p_opportunity_id,p_decision,coalesce(p_note,''))
 on conflict(student_id,opportunity_id) do update
 set decision=excluded.decision,note=excluded.note,updated_at=now()
 returning * into result;
 return result;
end;
$$;
revoke all on function public.onepath_save_opportunity_decision(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.onepath_save_opportunity_decision(uuid,uuid,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
