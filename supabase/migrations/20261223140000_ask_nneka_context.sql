-- Ask Nneka: consent-gated cycle context for the curated knowledge-base assistant.
-- SECURITY INVOKER — reads only the caller's own rows through RLS.
-- Never includes the private sexual-activity log or questionnaire answers.

create or replace function public.ask_nneka_context()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.menstrual_profiles%rowtype;
  v_pred public.cycle_predictions%rowtype;
  v_today date;
  v_phase text;
  v_period_end date;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_profile from public.menstrual_profiles where user_id = v_user;
  if v_profile.user_id is null then
    return jsonb_build_object('consented', false, 'region', 'NG');
  end if;
  if not v_profile.ai_context_consent then
    return jsonb_build_object('consented', false, 'region', v_profile.region);
  end if;

  v_today := (now() at time zone coalesce(v_profile.timezone, 'Africa/Lagos'))::date;
  select * into v_pred
  from public.cycle_predictions
  where user_id = v_user and superseded_at is null;

  if v_pred.id is not null and v_pred.based_on_cycle_start is not null then
    v_period_end := v_pred.based_on_cycle_start + v_pred.period_length - 1;
    v_phase := case
      when v_today >= v_pred.next_period_start then 'late'
      when v_today < v_pred.based_on_cycle_start then null
      when v_today <= v_period_end then 'menstrual'
      when v_pred.ovulation_date is not null and abs(v_today - v_pred.ovulation_date) <= 1 then 'ovulatory'
      when v_pred.ovulation_date is not null and v_today < v_pred.ovulation_date then 'follicular'
      else 'luteal'
    end;
    -- "late" only once the predicted start has passed.
    if v_phase = 'late' and v_today = v_pred.next_period_start then
      v_phase := 'due_today';
    end if;
  end if;

  return jsonb_build_object(
    'consented', true,
    'region', v_profile.region,
    'today', v_today,
    'pregnancy_intention', v_profile.pregnancy_intention,
    'has_prediction', v_pred.id is not null,
    'cycle_day', case when v_pred.based_on_cycle_start is not null
                      then v_today - v_pred.based_on_cycle_start + 1 end,
    'phase', v_phase,
    'next_period_start', v_pred.next_period_start,
    'days_late', case when v_pred.id is not null
                      then greatest(0, v_today - v_pred.next_period_start) end,
    'ovulation_date', v_pred.ovulation_date,
    'fertile_start', v_pred.fertile_start,
    'fertile_end', v_pred.fertile_end,
    'confidence', v_pred.confidence,
    'is_irregular', v_pred.is_irregular,
    'baseline_length', v_profile.baseline_cycle_length,
    'recent_symptoms', coalesce((
      select jsonb_agg(distinct s.symptom_code)
      from public.cycle_symptoms s
      join public.cycle_day_logs d on d.id = s.day_log_id
      where s.user_id = v_user and d.log_date >= v_today - 14
    ), '[]'::jsonb),
    'recurring_pms', coalesce((
      select jsonb_agg(x.symptom_code)
      from (
        select h.symptom_code
        from public.symptom_history h
        where h.user_id = v_user and h.days_before_next_period between 1 and 7
        group by h.symptom_code
        having count(distinct h.cycle_start_date) >= 2
        order by count(distinct h.cycle_start_date) desc
        limit 3
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.ask_nneka_context() from public, anon;
grant execute on function public.ask_nneka_context() to authenticated;
