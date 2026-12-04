-- Sem adaptador próprio, estes sites só seriam cobertos via Google Flights (fase 2 do motor).
-- Até lá, o estado real é indisponível (o motivo original fica no status_reason).
update sites set support_status = 'unavailable'
where household_id is null and adapter = 'none' and support_status = 'partial';
