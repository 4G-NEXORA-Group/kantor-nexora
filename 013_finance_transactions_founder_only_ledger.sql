-- 4G NEXORA GROUP — Migration 013: Founder-only finance ledger
-- Apply after the existing HQ schema and security migrations.
-- Financial records are private to Founder. Hard deletion is intentionally unavailable.

begin;

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  amount bigint not null check (amount > 0 and amount <= 999999999999999),
  category text not null check (char_length(btrim(category)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  transaction_date date not null default current_date,
  payment_method text not null default 'Transfer' check (char_length(btrim(payment_method)) between 2 and 40),
  reference_code text not null default '' check (char_length(reference_code) <= 120),
  status text not null default 'posted' check (status in ('posted', 'void')),
  void_reason text not null default '',
  voided_at timestamptz,
  voided_by uuid references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_transactions_void_state_check check (
    (status = 'posted' and void_reason = '' and voided_at is null and voided_by is null)
    or
    (status = 'void' and char_length(btrim(void_reason)) >= 5 and voided_at is not null and voided_by is not null)
  )
);

create index if not exists finance_transactions_date_idx
  on public.finance_transactions (transaction_date desc, created_at desc);
create index if not exists finance_transactions_status_date_idx
  on public.finance_transactions (status, transaction_date desc);

alter table public.finance_transactions enable row level security;

revoke all on public.finance_transactions from anon, authenticated;
grant select, insert, update on public.finance_transactions to authenticated;

drop policy if exists "founders read finance transactions" on public.finance_transactions;
drop policy if exists "founders create finance transactions" on public.finance_transactions;
drop policy if exists "founders update finance transactions" on public.finance_transactions;

create policy "founders read finance transactions"
on public.finance_transactions
for select to authenticated
using ((select private.current_member_role()) = 'founder'::public.member_role);

create policy "founders create finance transactions"
on public.finance_transactions
for insert to authenticated
with check (
  (select private.current_member_role()) = 'founder'::public.member_role
  and created_by = (select auth.uid())
  and status = 'posted'
  and voided_at is null
  and voided_by is null
  and void_reason = ''
);

create policy "founders update finance transactions"
on public.finance_transactions
for update to authenticated
using (
  (select private.current_member_role()) = 'founder'::public.member_role
  and created_by = (select auth.uid())
)
with check (
  (select private.current_member_role()) = 'founder'::public.member_role
  and created_by = (select auth.uid())
);

create or replace function public.guard_finance_transaction_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.created_by is distinct from auth.uid() then
      raise exception 'Finance transactions must be created by the signed-in Founder.';
    end if;
    if new.status <> 'posted' or new.voided_at is not null or new.voided_by is not null or new.void_reason <> '' then
      raise exception 'New finance transactions must start as posted.';
    end if;
    new.updated_at := now();
    return new;
  end if;

  if old.status = 'void' then
    raise exception 'A voided finance transaction is immutable.';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'The creator of a finance transaction cannot be changed.';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'The creation timestamp cannot be changed.';
  end if;

  if new.status = 'void' then
    if char_length(btrim(new.void_reason)) < 5 then
      raise exception 'A reason of at least 5 characters is required to void a transaction.';
    end if;
    new.voided_at := coalesce(new.voided_at, now());
    new.voided_by := auth.uid();
  elsif new.status = 'posted' then
    new.void_reason := '';
    new.voided_at := null;
    new.voided_by := null;
  else
    raise exception 'Invalid finance transaction status.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_finance_transaction_write() from public, anon, authenticated;

drop trigger if exists finance_transaction_guard on public.finance_transactions;
create trigger finance_transaction_guard
before insert or update on public.finance_transactions
for each row execute function public.guard_finance_transaction_write();

create or replace function public.log_finance_transaction_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_name text;
  audit_metadata jsonb;
begin
  if tg_op = 'INSERT' then
    event_name := 'finance_transaction_created';
    audit_metadata := jsonb_build_object(
      'transaction_type', new.transaction_type,
      'amount', new.amount,
      'category', new.category,
      'transaction_date', new.transaction_date,
      'payment_method', new.payment_method,
      'status', new.status
    );
  else
    if old.status is distinct from new.status and new.status = 'void' then
      event_name := 'finance_transaction_voided';
    else
      event_name := 'finance_transaction_updated';
    end if;
    audit_metadata := jsonb_build_object(
      'old_type', old.transaction_type,
      'new_type', new.transaction_type,
      'old_amount', old.amount,
      'new_amount', new.amount,
      'old_category', old.category,
      'new_category', new.category,
      'old_date', old.transaction_date,
      'new_date', new.transaction_date,
      'old_status', old.status,
      'new_status', new.status,
      'void_reason', case when new.status = 'void' then new.void_reason else '' end
    );
  end if;

  insert into public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  values (auth.uid(), event_name, 'finance_transaction', new.id::text, audit_metadata);

  return new;
end;
$$;

revoke all on function public.log_finance_transaction_change() from public, anon, authenticated;

drop trigger if exists finance_transaction_audit_trail on public.finance_transactions;
create trigger finance_transaction_audit_trail
after insert or update on public.finance_transactions
for each row execute function public.log_finance_transaction_change();

comment on table public.finance_transactions is
  'Founder-only internal financial ledger for 4G NEXORA Group. No hard deletes; voiding is audited.';
comment on column public.finance_transactions.amount is
  'Positive whole-number amount in Indonesian Rupiah (IDR). Direction is stored in transaction_type.';

commit;
