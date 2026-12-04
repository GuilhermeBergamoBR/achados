-- copy_category_tree chamada via PostgREST (pg_safeupdate ativo): DELETE precisa de WHERE.
create or replace function copy_category_tree(p_household uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_new uuid;
begin
  if exists (select 1 from categories where household_id = p_household) then return; end if;
  create temp table if not exists _cat_map (old_id uuid primary key, new_id uuid) on commit drop;
  for r in select * from categories where household_id is null and parent_id is null order by sort loop
    insert into categories (household_id, slug, name, icon, criteria_kind, sort)
    values (p_household, r.slug, r.name, r.icon, r.criteria_kind, r.sort) returning id into v_new;
    insert into _cat_map values (r.id, v_new);
  end loop;
  for r in select c.*, m.new_id as new_parent from categories c join _cat_map m on m.old_id = c.parent_id where c.household_id is null order by c.sort loop
    insert into categories (household_id, parent_id, slug, name, icon, criteria_kind, sort)
    values (p_household, r.new_parent, r.slug, r.name, r.icon, r.criteria_kind, r.sort) returning id into v_new;
    insert into _cat_map values (r.id, v_new);
  end loop;
  update watches w set category_id = m.new_id from _cat_map m where w.household_id = p_household and w.category_id = m.old_id;
  update watches w set subcategory_id = m.new_id from _cat_map m where w.household_id = p_household and w.subcategory_id = m.old_id;
  delete from _cat_map where true; -- pg_safeupdate (PostgREST) exige WHERE
end $$;

revoke all on function copy_category_tree(uuid) from public, anon, authenticated;
grant execute on function copy_category_tree(uuid) to service_role;
