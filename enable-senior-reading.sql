-- Run once in the existing Summer Learning Academy Supabase SQL Editor.
-- Extends the summary validator only; no history, pairings, or privacy policies change.
do $migration$
declare
  definition text := pg_get_functiondef('academy_private.valid_summary(jsonb,integer)'::regprocedure);
  old_list text := '''seniorMath'',''physics'',''chemistry'',''biology'',''earth'',''social'',''brain''';
  new_list text := '''seniorMath'',''physics'',''chemistry'',''biology'',''earth'',''social'',''reading'',''brain''';
  sample jsonb := '{"version":1,"total":1,"independent":1,"supported":0,"review":0,"needsPractice":0,"subjects":{"reading":{"total":1,"independent":1,"supported":0,"review":0,"needsPractice":0}},"days":{"2026-12-16":1},"skills":{"reading":{"Inference":{"level":1,"practice":false,"mastered":false}}}}';
begin
  if position(old_list in definition)>0 then
    execute replace(definition,old_list,new_list);
  end if;
  if not academy_private.valid_summary(sample,2) or not academy_private.valid_summary(sample,1) then
    raise exception 'Reading validator not updated; no database changes saved.';
  end if;
end
$migration$;
