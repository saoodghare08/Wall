-- Optimized Initial Schema with Clean Slate Support

-- Clean up old versions if they exist
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_transaction_change on public.transactions;
drop function if exists public.handle_new_user();
drop function if exists public.update_account_balance();
drop table if exists public.transactions cascade;
drop table if exists public.accounts cascade;
drop table if exists public.categories cascade;
drop table if exists public.profiles cascade;
drop table if exists public.exchange_rate_cache cascade;
drop schema if exists private cascade;

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Create a private schema for security-definer functions
create schema private;

-- 1. Profiles table
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  avatar_url text,
  default_currency text default 'AED',
  created_at timestamptz default now()
);

-- 2. Accounts table
create table public.accounts (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  type text check (type in ('bank', 'cash', 'credit_card', 'savings')) not null,
  currency text default 'AED' not null,
  balance numeric(12,2) default 0 not null,
  color text,
  icon text,
  is_default boolean default false,
  created_at timestamptz default now()
);

-- Index foreign keys
create index idx_accounts_user_id on public.accounts(user_id);

-- 3. Categories table
create table public.categories (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  icon text,
  color text,
  type text check (type in ('expense', 'income')) not null,
  is_default boolean default false,
  created_at timestamptz default now()
);

-- Index foreign keys
create index idx_categories_user_id on public.categories(user_id);

-- 4. Transactions table
create table public.transactions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  account_id uuid references public.accounts(id) on delete cascade not null,
  category_id uuid references public.categories(id) on delete set null,
  type text check (type in ('income', 'expense', 'transfer')) not null,
  amount numeric(12,2) not null,
  transfer_to_account_id uuid references public.accounts(id) on delete cascade,
  transfer_amount numeric(12,2),
  exchange_rate numeric(10,6),
  note text,
  date date default current_date not null,
  created_at timestamptz default now()
);

-- Index foreign keys
create index idx_transactions_user_id on public.transactions(user_id);
create index idx_transactions_account_id on public.transactions(account_id);
create index idx_transactions_category_id on public.transactions(category_id);
create index idx_transactions_transfer_to_account_id on public.transactions(transfer_to_account_id);
create index idx_transactions_date on public.transactions(date desc);

-- 5. Exchange rate cache
create table public.exchange_rate_cache (
  id serial primary key,
  base_currency text not null,
  target_currency text not null,
  rate numeric(10,6) not null,
  fetched_at timestamptz default now(),
  unique(base_currency, target_currency)
);

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.exchange_rate_cache enable row level security;

-- Explicitly Grant Access
grant usage on schema public to anon, authenticated;
grant all on public.profiles to authenticated;
grant all on public.accounts to authenticated;
grant all on public.categories to authenticated;
grant all on public.transactions to authenticated;
grant select on public.exchange_rate_cache to authenticated;

-- RLS Policies
create policy "Users can view their own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update their own profile" on public.profiles for update using (auth.uid() = id);

create policy "Users can manage their own accounts" on public.accounts for all using (auth.uid() = user_id);

create policy "Users can view system categories or their own" on public.categories for select using (user_id is null or auth.uid() = user_id);
create policy "Users can manage their own categories" on public.categories for all using (auth.uid() = user_id);

create policy "Users can manage their own transactions" on public.transactions for all using (auth.uid() = user_id);

create policy "Anyone can view exchange rates" on public.exchange_rate_cache for select using (true);

-- Functions
create function private.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  
  insert into public.accounts (user_id, name, type, currency, is_default, color)
  values 
    (new.id, 'Cash', 'cash', 'AED', true, '#4ADE80'),
    (new.id, 'Main Bank', 'bank', 'AED', false, '#3B82F6');
    
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure private.handle_new_user();

create function private.update_account_balance()
returns trigger as $$
begin
  if (tg_op = 'INSERT') then
    if (new.type = 'income') then
      update public.accounts set balance = balance + new.amount where id = new.account_id;
    elsif (new.type = 'expense') then
      update public.accounts set balance = balance - new.amount where id = new.account_id;
    elsif (new.type = 'transfer') then
      update public.accounts set balance = balance - new.amount where id = new.account_id;
      update public.accounts set balance = balance + new.transfer_amount where id = new.transfer_to_account_id;
    end if;
  elsif (tg_op = 'DELETE') then
    if (old.type = 'income') then
      update public.accounts set balance = balance - old.amount where id = old.account_id;
    elsif (old.type = 'expense') then
      update public.accounts set balance = balance + old.amount where id = old.account_id;
    elsif (old.type = 'transfer') then
      update public.accounts set balance = balance + old.amount where id = old.account_id;
      update public.accounts set balance = balance - old.transfer_amount where id = old.transfer_to_account_id;
    end if;
  elsif (tg_op = 'UPDATE') then
    if (old.type = 'income') then
      update public.accounts set balance = balance - old.amount where id = old.account_id;
    elsif (old.type = 'expense') then
      update public.accounts set balance = balance + old.amount where id = old.account_id;
    elsif (old.type = 'transfer') then
      update public.accounts set balance = balance + old.amount where id = old.account_id;
      update public.accounts set balance = balance - old.transfer_amount where id = old.transfer_to_account_id;
    end if;

    if (new.type = 'income') then
      update public.accounts set balance = balance + new.amount where id = new.account_id;
    elsif (new.type = 'expense') then
      update public.accounts set balance = balance - new.amount where id = new.account_id;
    elsif (new.type = 'transfer') then
      update public.accounts set balance = balance - new.amount where id = new.account_id;
      update public.accounts set balance = balance + new.transfer_amount where id = new.transfer_to_account_id;
    end if;
  end if;
  return null;
end;
$$ language plpgsql security definer;

create trigger on_transaction_change
  after insert or update or delete on public.transactions
  for each row execute procedure private.update_account_balance();

-- Seed Categories
insert into public.categories (name, icon, color, type, is_default)
values
  ('Food & Drink', 'Utensils', '#F87171', 'expense', true),
  ('Shopping', 'ShoppingBag', '#FB923C', 'expense', true),
  ('Transport', 'Car', '#FBBF24', 'expense', true),
  ('Bills', 'Receipt', '#34D399', 'expense', true),
  ('Entertainment', 'Gamepad2', '#60A5FA', 'expense', true),
  ('Salary', 'Wallet', '#818CF8', 'income', true),
  ('Freelance', 'Laptop', '#A78BFA', 'income', true),
  ('Gift', 'Gift', '#F472B6', 'income', true),
  ('Refund', 'RefreshCcw', '#34D399', 'income', true),
  ('Other', 'MoreHorizontal', '#94A3B8', 'expense', true);
