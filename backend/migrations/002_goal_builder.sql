-- Additive Goal Builder storage: no new tables, no existing data rewritten.
alter table public.goals add column if not exists direction_id uuid references public.student_directions(id);
alter table public.goals add column if not exists plan_data jsonb;

-- Save a reviewed plan and all milestone rows atomically. SECURITY INVOKER preserves table policies.
create or replace function public.onepath_save_goal(
    p_student_id uuid, p_goal jsonb, p_milestones jsonb, p_goal_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
    v_goal_id uuid := coalesce(p_goal_id, gen_random_uuid());
    v_goal public.goals;
    v_milestone public.milestones;
    v_item jsonb;
begin
    if not exists(select 1 from public.student_profiles where id=p_student_id) then
        raise exception 'Student profile not found';
    end if;
    if jsonb_typeof(p_milestones) <> 'array' or jsonb_array_length(p_milestones)=0 then
        raise exception 'A goal needs milestones';
    end if;
    if p_goal_id is not null then
        perform 1 from public.goals where id=p_goal_id and student_id=p_student_id for update;
        if not found then raise exception 'Goal not found for this student'; end if;
    end if;
    if nullif(p_goal->>'direction_id','') is not null and not exists(
        select 1 from public.student_directions where id=(p_goal->>'direction_id')::uuid and student_id=p_student_id
    ) then raise exception 'Saved direction does not belong to this student'; end if;
    if exists(select 1 from public.milestones m where m.goal_id=v_goal_id and m.completed=true
        and not exists(select 1 from jsonb_array_elements(p_milestones) x where (x->>'id')::uuid=m.id)) then
        raise exception 'Completed milestones must be retained';
    end if;
    select * into v_goal from jsonb_populate_record(null::public.goals,
        p_goal || jsonb_build_object('id',v_goal_id,'student_id',p_student_id));
    if p_goal_id is null then
        insert into public.goals(id,student_id,direction_id,title,description,weekly_hours,deadline,status,plan_data)
        values(v_goal_id,p_student_id,v_goal.direction_id,v_goal.title,v_goal.description,v_goal.weekly_hours,v_goal.deadline,v_goal.status,v_goal.plan_data);
    else
        update public.goals set direction_id=v_goal.direction_id,title=v_goal.title,description=v_goal.description,
            weekly_hours=v_goal.weekly_hours,deadline=v_goal.deadline,status=v_goal.status,plan_data=v_goal.plan_data
        where id=v_goal_id and student_id=p_student_id;
    end if;
    for v_item in select * from jsonb_array_elements(p_milestones) loop
        if exists(select 1 from public.milestones where id=(v_item->>'id')::uuid and goal_id<>v_goal_id) then
            raise exception 'Milestone belongs to another goal';
        end if;
        select * into v_milestone from jsonb_populate_record(null::public.milestones,
            v_item || jsonb_build_object('goal_id',v_goal_id));
        insert into public.milestones(id,goal_id,title,deadline,estimated_hours,completed)
        values(v_milestone.id,v_goal_id,v_milestone.title,v_milestone.deadline,v_milestone.estimated_hours,v_milestone.completed)
        on conflict(id) do update set title=excluded.title,deadline=excluded.deadline,
            estimated_hours=excluded.estimated_hours,completed=excluded.completed;
    end loop;
    delete from public.milestones m where m.goal_id=v_goal_id and coalesce(m.completed,false)=false
        and not exists(select 1 from jsonb_array_elements(p_milestones) x where (x->>'id')::uuid=m.id);
    return v_goal_id;
end;
$$;
