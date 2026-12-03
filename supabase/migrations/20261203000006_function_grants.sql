-- Funções nascem executáveis por PUBLIC no Postgres. Fechamos tudo e liberamos só o necessário.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  current_profile_id(), current_household_id(),
  get_offer_detail(uuid), get_digest(uuid), get_summary(),
  mark_notification_opened(uuid), submit_feedback(uuid, feedback_value),
  register_push_subscription(text, text, text, text, text, text),
  accept_invite(text), request_site_test(text, uuid)
to authenticated;

-- página de pareamento da Fase 1 (sem login): só esta
grant execute on function pair_push_subscription(text, text, text, text, text, text, text) to anon, authenticated;

-- usadas internamente pelas policies de RLS (avaliadas com o papel do usuário)
grant execute on function current_profile_id(), current_household_id() to anon;

grant execute on all functions in schema public to service_role;
