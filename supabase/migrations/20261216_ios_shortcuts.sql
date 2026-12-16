-- iOS Shortcuts API Keys & Fast Transaction Logging RPC
-- Safe to run on existing database (preserves auth.users, profiles, accounts, categories, transactions)

create table if not exists public.shortcut_keys (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  label text default 'iPhone Shortcut' not null,
  key_hash text not null unique,
  key_prefix text not null,
  last_used_at timestamptz,
  created_at timestamptz default now()
);

create index if not exists idx_shortcut_keys_user_id on public.shortcut_keys(user_id);

alter table public.shortcut_keys enable row level security;

grant all on public.shortcut_keys to authenticated;

drop policy if exists "Users can manage their own shortcut keys" on public.shortcut_keys;
create policy "Users can manage their own shortcut keys"
  on public.shortcut_keys
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Security-definer RPC that verifies SHA-256 shortcut API key, fuzzy-matches Account & Category,
-- inserts the transaction (firing account balance trigger), and returns the updated account balance.
create or replace function public.create_shortcut_transaction(
  p_key_hash text,
  p_amount numeric,
  p_type text default 'expense',
  p_account text default null,
  p_category text default null,
  p_note text default null,
  p_date date default current_date,
  p_to_account text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_key_id uuid;
  v_type text;
  v_account_id uuid;
  v_account_name text;
  v_account_currency text;
  v_to_account_id uuid;
  v_to_account_name text;
  v_to_account_currency text;
  v_category_id uuid;
  v_category_name text;
  v_transfer_amount numeric;
  v_exchange_rate numeric;
  v_tx_id uuid;
  v_new_balance numeric;
begin
  -- 1. Verify API key hash
  select user_id, id
    into v_user_id, v_key_id
    from public.shortcut_keys
   where key_hash = p_key_hash
   limit 1;

  if v_user_id is null then
    raise exception 'Invalid or revoked Shortcut API key';
  end if;

  update public.shortcut_keys
     set last_used_at = now()
   where id = v_key_id;

  -- 2. Validate amount & transaction type
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than 0';
  end if;

  v_type := lower(coalesce(nullif(trim(p_type), ''), 'expense'));
  if v_type not in ('expense', 'income', 'transfer') then
    raise exception 'Invalid type "%". Must be expense, income, or transfer', v_type;
  end if;

  -- 3. Resolve source account (exact -> fuzzy Apple Pay card match -> default account)
  if p_account is not null and trim(p_account) <> '' then
    select id, name, currency
      into v_account_id, v_account_name, v_account_currency
      from public.accounts
     where user_id = v_user_id
       and (
         lower(name) = lower(trim(p_account))
         or lower(name) like '%' || lower(trim(p_account)) || '%'
         or lower(trim(p_account)) like '%' || lower(name) || '%'
       )
     order by
       case when lower(name) = lower(trim(p_account)) then 0 else 1 end,
       is_default desc
     limit 1;
  end if;

  if v_account_id is null then
    select id, name, currency
      into v_account_id, v_account_name, v_account_currency
      from public.accounts
     where user_id = v_user_id
     order by is_default desc, created_at asc
     limit 1;
  end if;

  if v_account_id is null then
    raise exception 'No accounts found for user. Create an account in Wall first.';
  end if;

  -- 4. Resolve transfer target OR category
  if v_type = 'transfer' then
    if p_to_account is not null and trim(p_to_account) <> '' then
      select id, name, currency
        into v_to_account_id, v_to_account_name, v_to_account_currency
        from public.accounts
       where user_id = v_user_id
         and id <> v_account_id
         and (
           lower(name) = lower(trim(p_to_account))
           or lower(name) like '%' || lower(trim(p_to_account)) || '%'
           or lower(trim(p_to_account)) like '%' || lower(name) || '%'
         )
       order by
         case when lower(name) = lower(trim(p_to_account)) then 0 else 1 end
       limit 1;
    end if;

    if v_to_account_id is null then
      select id, name, currency
        into v_to_account_id, v_to_account_name, v_to_account_currency
        from public.accounts
       where user_id = v_user_id
         and id <> v_account_id
       order by is_default desc, created_at asc
       limit 1;
    end if;

    if v_to_account_id is null then
      raise exception 'A destination account is required for transfers.';
    end if;

    v_exchange_rate := case when v_account_currency = v_to_account_currency then 1 else 22.5 end;
    v_transfer_amount := p_amount * v_exchange_rate;
  else
    if p_category is not null and trim(p_category) <> '' then
      select id, name
        into v_category_id, v_category_name
        from public.categories
       where (user_id = v_user_id or user_id is null)
         and type = v_type
         and (
           lower(name) = lower(trim(p_category))
           or lower(name) like '%' || lower(trim(p_category)) || '%'
           or lower(trim(p_category)) like '%' || lower(name) || '%'
         )
       order by
         case when user_id = v_user_id then 0 else 1 end,
         case when lower(name) = lower(trim(p_category)) then 0 else 1 end
       limit 1;
    end if;

    if v_category_id is null then
      select id, name
        into v_category_id, v_category_name
        from public.categories
       where (user_id = v_user_id or user_id is null)
         and type = v_type
       order by
         case when lower(name) = 'other' then 0 else 1 end,
         is_default desc,
         created_at asc
       limit 1;
    end if;
  end if;

  -- 5. Insert transaction (triggers private.update_account_balance automatically)
  insert into public.transactions (
    user_id,
    account_id,
    category_id,
    type,
    amount,
    transfer_to_account_id,
    transfer_amount,
    exchange_rate,
    note,
    date
  )
  values (
    v_user_id,
    v_account_id,
    v_category_id,
    v_type,
    round(p_amount, 2),
    v_to_account_id,
    v_transfer_amount,
    v_exchange_rate,
    nullif(trim(coalesce(p_note, '')), ''),
    coalesce(p_date, current_date)
  )
  returning id into v_tx_id;

  select balance into v_new_balance from public.accounts where id = v_account_id;

  return jsonb_build_object(
    'id', v_tx_id,
    'type', v_type,
    'amount', round(p_amount, 2),
    'currency', v_account_currency,
    'account', v_account_name,
    'new_balance', v_new_balance,
    'category', v_category_name,
    'to_account', v_to_account_name,
    'note', nullif(trim(coalesce(p_note, '')), ''),
    'date', coalesce(p_date, current_date)
  );
end;
$$;

grant execute on function public.create_shortcut_transaction(text, numeric, text, text, text, text, date, text) to anon, authenticated;
