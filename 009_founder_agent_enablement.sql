-- 4G NEXORA GROUP — Migration 009: Founder-controlled agent enablement
-- Run AFTER migrations 001–008.
-- Allows Founder to authorize individual agents while global AI Runtime stays OFF.
-- It does not activate the global runtime or any external action integration.

begin;

create or replace function public.log_agent_configuration_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.configuration is distinct from new.configuration then
    insert into public.audit_logs(actor_id, action, resource_type, resource_id, metadata)
    values (
      auth.uid(),
      'agent_configuration_updated',
      'agent',
      new.id,
      jsonb_build_object('agent_name', new.name, 'runtime_enabled', new.enabled)
    );
  end if;

  if new.enabled is distinct from old.enabled then
    if coalesce(private.current_member_role()::text, '') <> 'founder' then
      raise exception 'Only the Founder may change agent runtime permission.';
    end if;

    -- Granting an agent permission is allowed only while the global runtime is OFF
    -- and Founder approval remains mandatory. Disabling an agent is always allowed.
    if new.enabled is true and not exists (
      select 1
      from public.agent_runtime_settings
      where id is true
        and runtime_enabled is false
        and require_founder_approval is true
    ) then
      raise exception 'Agents may be authorized only while global AI Runtime is OFF and Founder approval is required.';
    end if;

    insert into public.audit_logs(actor_id, action, resource_type, resource_id, metadata)
    values (
      auth.uid(),
      case when new.enabled then 'agent_runtime_permission_granted'
           else 'agent_runtime_permission_revoked' end,
      'agent',
      new.id,
      jsonb_build_object(
        'agent_name', new.name,
        'agent_enabled', new.enabled,
        'global_runtime_enabled', false,
        'founder_approval_required', true
      )
    );
  end if;

  return new;
end;
$function$;

commit;
