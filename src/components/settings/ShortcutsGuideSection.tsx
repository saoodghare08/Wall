'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Zap,
  Copy,
  Check,
  Key,
  Plus,
  Trash2,
  CreditCard,
  Smartphone,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ShortcutKeyRecord {
  id: string
  label: string
  key_prefix: string
  last_used_at: string | null
  created_at: string
}

const SHORTCUTS_MIGRATION_SQL = `-- Run once in Supabase SQL Editor to enable iPhone Shortcuts API Keys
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
create policy "Users can manage their own shortcut keys" on public.shortcut_keys
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.create_shortcut_transaction(
  p_key_hash text, p_amount numeric, p_type text default 'expense',
  p_account text default null, p_category text default null,
  p_note text default null, p_date date default current_date, p_to_account text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid; v_key_id uuid; v_type text;
  v_account_id uuid; v_account_name text; v_account_currency text;
  v_to_account_id uuid; v_to_account_name text; v_to_account_currency text;
  v_category_id uuid; v_category_name text;
  v_transfer_amount numeric; v_exchange_rate numeric;
  v_tx_id uuid; v_new_balance numeric;
begin
  select user_id, id into v_user_id, v_key_id from public.shortcut_keys where key_hash = p_key_hash limit 1;
  if v_user_id is null then raise exception 'Invalid or revoked Shortcut API key'; end if;
  update public.shortcut_keys set last_used_at = now() where id = v_key_id;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than 0'; end if;
  v_type := lower(coalesce(nullif(trim(p_type), ''), 'expense'));
  if v_type not in ('expense', 'income', 'transfer') then raise exception 'Invalid type'; end if;

  if p_account is not null and trim(p_account) <> '' then
    select id, name, currency into v_account_id, v_account_name, v_account_currency
      from public.accounts where user_id = v_user_id
       and (lower(name) = lower(trim(p_account)) or lower(name) like '%' || lower(trim(p_account)) || '%' or lower(trim(p_account)) like '%' || lower(name) || '%')
     order by case when lower(name) = lower(trim(p_account)) then 0 else 1 end, is_default desc limit 1;
  end if;
  if v_account_id is null then
    select id, name, currency into v_account_id, v_account_name, v_account_currency
      from public.accounts where user_id = v_user_id order by is_default desc, created_at asc limit 1;
  end if;
  if v_account_id is null then raise exception 'No accounts found'; end if;

  if v_type = 'transfer' then
    select id, name, currency into v_to_account_id, v_to_account_name, v_to_account_currency
      from public.accounts where user_id = v_user_id and id <> v_account_id
       and (p_to_account is null or lower(name) like '%' || lower(trim(p_to_account)) || '%' or lower(trim(p_to_account)) like '%' || lower(name) || '%')
     order by is_default desc, created_at asc limit 1;
    if v_to_account_id is null then raise exception 'Destination account required'; end if;
    v_exchange_rate := case when v_account_currency = v_to_account_currency then 1 else 22.5 end;
    v_transfer_amount := p_amount * v_exchange_rate;
  else
    if p_category is not null and trim(p_category) <> '' then
      select id, name into v_category_id, v_category_name from public.categories
       where (user_id = v_user_id or user_id is null) and type = v_type
         and (lower(name) = lower(trim(p_category)) or lower(name) like '%' || lower(trim(p_category)) || '%' or lower(trim(p_category)) like '%' || lower(name) || '%')
       order by case when user_id = v_user_id then 0 else 1 end, case when lower(name) = lower(trim(p_category)) then 0 else 1 end limit 1;
    end if;
    if v_category_id is null then
      select id, name into v_category_id, v_category_name from public.categories
       where (user_id = v_user_id or user_id is null) and type = v_type
       order by case when lower(name) = 'other' then 0 else 1 end, is_default desc limit 1;
    end if;
  end if;

  insert into public.transactions (user_id, account_id, category_id, type, amount, transfer_to_account_id, transfer_amount, exchange_rate, note, date)
  values (v_user_id, v_account_id, v_category_id, v_type, round(p_amount, 2), v_to_account_id, v_transfer_amount, v_exchange_rate, nullif(trim(coalesce(p_note, '')), ''), coalesce(p_date, current_date))
  returning id into v_tx_id;

  select balance into v_new_balance from public.accounts where id = v_account_id;
  return jsonb_build_object('id', v_tx_id, 'type', v_type, 'amount', round(p_amount, 2), 'currency', v_account_currency, 'account', v_account_name, 'new_balance', v_new_balance, 'category', v_category_name, 'to_account', v_to_account_name, 'note', p_note, 'date', coalesce(p_date, current_date));
end;
$$;
grant execute on function public.create_shortcut_transaction(text, numeric, text, text, text, text, date, text) to anon, authenticated;`

export function ShortcutsGuideSection({
  onToast,
}: {
  onToast?: (type: 'success' | 'error', msg: string) => void
}) {
  const [origin, setOrigin] = useState('https://your-wall-domain.com')
  const [keys, setKeys] = useState<ShortcutKeyRecord[]>([])
  const [needsMigration, setNeedsMigration] = useState(false)
  const [loadingKeys, setLoadingKeys] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [freshApiKey, setFreshApiKey] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [guideTab, setGuideTab] = useState<'quick' | 'apple_pay'>('quick')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin)
    }
  }, [])

  const fetchKeys = useCallback(async () => {
    setLoadingKeys(true)
    try {
      const res = await fetch('/api/shortcuts/keys')
      const data = await res.json()
      if (res.ok) {
        setKeys(data.keys || [])
        setNeedsMigration(Boolean(data.needsMigration))
      }
    } catch {
      // ignore
    } finally {
      setLoadingKeys(false)
    }
  }, [])

  useEffect(() => {
    fetchKeys()
  }, [fetchKeys])

  const copyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      onToast?.('success', `${label} copied to clipboard`)
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev))
      }, 2200)
    } catch {
      onToast?.('error', 'Could not copy to clipboard')
    }
  }

  const handleGenerateKey = async () => {
    setGenerating(true)
    try {
      const res = await fetch('/api/shortcuts/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: 'iPhone Shortcut' }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.needsMigration) setNeedsMigration(true)
        throw new Error(data.error || 'Failed to generate key')
      }
      setFreshApiKey(data.apiKey)
      setKeys((prev) => [data.keyRecord, ...prev])
      onToast?.('success', 'Shortcut API key generated! Copy it now.')
    } catch (err: unknown) {
      onToast?.('error', err instanceof Error ? err.message : 'Could not generate key')
    } finally {
      setGenerating(false)
    }
  }

  const handleRevokeKey = async (id: string) => {
    try {
      const res = await fetch(`/api/shortcuts/keys?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to revoke key')
      setKeys((prev) => prev.filter((k) => k.id !== id))
      onToast?.('success', 'Shortcut key revoked')
    } catch (err: unknown) {
      onToast?.('error', err instanceof Error ? err.message : 'Failed to revoke key')
    }
  }

  const endpointUrl = `${origin}/api/shortcuts/transaction`

  const sampleJsonPayload = JSON.stringify(
    {
      amount: 28.5,
      type: 'expense',
      account: 'DIB',
      category: 'Food & Drink',
      note: 'Coffee',
    },
    null,
    2
  )

  return (
    <div className="space-y-4">
      {/* Section Header Banner */}
      <div className="ios-card p-4 bg-linear-to-br from-primary to-blue-600 text-white">
        <div className="flex items-center gap-2 mb-1">
          <Zap className="w-4 h-4 fill-white" />
          <h4 className="text-sm font-black tracking-tight">
            iPhone Shortcuts & Apple Pay Endpoint
          </h4>
        </div>
        <p className="text-[11px] text-white/85 leading-relaxed">
          Log expenses in 1 second from your iPhone Action Button, Back Tap, Siri, or
          automatically every time you tap Apple Pay.
        </p>
      </div>

      {/* Database Migration Notice (only shown if public.shortcut_keys hasn't been created yet) */}
      {needsMigration && (
        <div className="ios-card p-3.5 bg-warning/10 border border-warning/30 space-y-2.5">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground">
                One-Time Database Setup Needed
              </p>
              <p className="text-[11px] text-secondary leading-snug mt-0.5">
                Copy the setup SQL below (or from{' '}
                <code>supabase/migrations/20261216_ios_shortcuts.sql</code>) and run it once in
                your Supabase SQL Editor.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyText('sql', SHORTCUTS_MIGRATION_SQL, 'Setup SQL')}
              className="flex-1 bg-card text-foreground text-xs font-bold py-2.5 px-3 rounded-xl border border-border-strong flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer wall-focus"
            >
              {copiedId === 'sql' ? (
                <Check className="w-3.5 h-3.5 text-success" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-primary" />
              )}
              <span>{copiedId === 'sql' ? 'SQL Copied!' : 'Copy Setup SQL'}</span>
            </button>
            <button
              type="button"
              onClick={fetchKeys}
              className="bg-primary text-white text-xs font-bold py-2 px-3 rounded-xl flex items-center gap-1 active:scale-95 transition-transform cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Re-check</span>
            </button>
          </div>
        </div>
      )}

      {/* Endpoint & API Key Card */}
      <div className="wall-card p-4 bg-card space-y-3.5">
        {/* Endpoint URL */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-secondary">
              POST Endpoint URL
            </span>
            <button
              type="button"
              onClick={() => copyText('url', endpointUrl, 'Endpoint URL')}
              className="text-[11px] font-bold text-primary flex items-center gap-1 cursor-pointer"
            >
              {copiedId === 'url' ? (
                <Check className="w-3 h-3 text-success" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedId === 'url' ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>
          <div className="bg-background rounded-xl px-3 py-2 text-[11px] font-mono text-foreground break-all select-all">
            {endpointUrl}
          </div>
        </div>

        {/* Newly Generated Plaintext Key Callout */}
        {freshApiKey && (
          <div className="p-3 rounded-xl bg-success/10 border border-success/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-success">
                New Secret Key (Copy Now — Shown Once)
              </span>
              <button
                type="button"
                onClick={() => copyText('freshKey', freshApiKey, 'Shortcut API Key')}
                className="bg-success text-white text-[10px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 active:scale-95 transition-transform cursor-pointer shrink-0"
              >
                {copiedId === 'freshKey' ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedId === 'freshKey' ? 'Copied!' : 'Copy Key'}</span>
              </button>
            </div>
            <p className="text-[11px] font-mono break-all bg-card rounded-lg p-2 text-foreground select-all border border-border">
              {freshApiKey}
            </p>
          </div>
        )}

        {/* Active Keys List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-secondary">
              Your Shortcut API Keys ({keys.length})
            </span>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateKey}
              className="text-xs font-bold text-primary flex items-center gap-1 active:opacity-70 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{generating ? 'Generating...' : 'Generate Key'}</span>
            </button>
          </div>

          {loadingKeys ? (
            <p className="text-xs text-secondary py-2">Checking keys...</p>
          ) : keys.length === 0 ? (
            <p className="text-xs text-secondary bg-background rounded-xl p-3">
              No active Shortcut keys yet. Tap <strong>Generate Key</strong> above to create one.
            </p>
          ) : (
            <div className="divide-y divide-border/50 border border-border/50 rounded-xl overflow-hidden">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="px-3 py-2.5 bg-background/40 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Key className="w-3.5 h-3.5 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold font-mono truncate">{k.key_prefix}</p>
                      <p className="text-[10px] text-secondary truncate">
                        {k.last_used_at
                          ? `Last used ${new Date(k.last_used_at).toLocaleDateString()}`
                          : 'Never used yet'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeKey(k.id)}
                    className="text-danger p-1.5 active:scale-90 transition-transform shrink-0 cursor-pointer"
                    title="Revoke key"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Step-by-Step iPhone Setup Guide (Quick Add vs Apple Pay Automation) */}
      <div className="wall-card p-4 bg-card space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-widest text-secondary">
            How to Add iPhone Shortcut
          </h4>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 bg-surface-raised p-1 rounded-xl border border-border">
          <button
            type="button"
            onClick={() => setGuideTab('quick')}
            className={cn(
              'min-h-[40px] py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer wall-focus',
              guideTab === 'quick'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-secondary hover:text-foreground'
            )}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Quick-Add Button</span>
          </button>
          <button
            type="button"
            onClick={() => setGuideTab('apple_pay')}
            className={cn(
              'min-h-[40px] py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer wall-focus',
              guideTab === 'apple_pay'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-secondary hover:text-foreground'
            )}
          >
            <CreditCard className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Apple Pay Auto</span>
          </button>
        </div>

        {guideTab === 'quick' ? (
          <ol className="space-y-3 text-xs text-foreground leading-relaxed">
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                Open the <strong>Shortcuts</strong> app on your iPhone, tap <strong>+</strong> in
                the top right, and name it <strong>Log Expense</strong>.
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                Add action <strong>Ask for Input</strong> → set type to <strong>Number</strong>{' '}
                with prompt <em>&quot;How much did you spend?&quot;</em>.
                <br />
                <span className="text-secondary text-[11px]">
                  (Optional: add a <strong>List</strong> + <strong>Choose from List</strong> for
                  Categories like Food &amp; Drink, Transport, Shopping, Bills, and another{' '}
                  <strong>Ask for Input</strong> for Note.)
                </span>
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div>
                  Add action <strong>Get Contents of URL</strong> and configure:
                </div>
                <ul className="bg-background rounded-xl p-2.5 text-[11px] space-y-1 text-secondary">
                  <li>
                    • <strong>URL:</strong> <code className="text-foreground">{endpointUrl}</code>
                  </li>
                  <li>
                    • <strong>Method:</strong> <code className="text-foreground">POST</code>
                  </li>
                  <li>
                    • <strong>Headers:</strong> Key <code>Authorization</code> → Value{' '}
                    <code>Bearer wall_sk_...</code>
                  </li>
                  <li>
                    • <strong>Request Body:</strong> <code className="text-foreground">JSON</code>{' '}
                    with keys:
                    <br />
                    <code>amount</code> (Provided Input), <code>account</code> (e.g.{' '}
                    <code>DIB</code> — optional, defaults to your Default Account),{' '}
                    <code>category</code> (Chosen Item), <code>note</code> (Text).
                  </li>
                </ul>
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <div>
                Add <strong>Get Dictionary Value</strong> → get key <code>message</code> from{' '}
                <em>Contents of URL</em>, then add <strong>Show Notification</strong> set to{' '}
                <em>Dictionary Value</em>.
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                5
              </span>
              <div>
                <strong>Pro Tip:</strong> Bind this shortcut to your iPhone{' '}
                <strong>Action Button</strong>, <strong>Lock Screen Control</strong>, or{' '}
                <strong>Settings → Accessibility → Touch → Back Tap (Double Tap)</strong> for
                instant 1-tap logging anywhere!
              </div>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-xs text-foreground leading-relaxed">
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                Open <strong>Shortcuts</strong> on iPhone → go to the{' '}
                <strong>Automation</strong> tab → tap <strong>+</strong> → select{' '}
                <strong>Transaction</strong> (iOS 17.2+).
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                Select your Apple Pay cards, choose <strong>Run Immediately</strong>, tap{' '}
                <strong>Next</strong>, and tap <strong>New Blank Automation</strong>.
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div>
                  Add <strong>Get Contents of URL</strong> (<code>POST</code> to{' '}
                  <code>{endpointUrl}</code>) with Header <code>Authorization</code> ={' '}
                  <code>Bearer wall_sk_...</code> and <strong>JSON</strong> body:
                </div>
                <ul className="bg-background rounded-xl p-2.5 text-[11px] space-y-1 text-secondary">
                  <li>
                    • <code>amount</code> → <strong>Shortcut Input → Amount</strong>{' '}
                    <em>(Wall automatically strips &quot;AED&quot; / currency symbols!)</em>
                  </li>
                  <li>
                    • <code>account</code> → <strong>Shortcut Input → Card or Pass</strong>{' '}
                    <em>(Fuzzy-matches DIB, E&amp; Money, Ajman Bank!)</em>
                  </li>
                  <li>
                    • <code>merchant</code> → <strong>Shortcut Input → Merchant</strong>{' '}
                    <em>(Saved automatically as the transaction note!)</em>
                  </li>
                </ul>
              </div>
            </li>

            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <div>
                Add <strong>Get Dictionary Value</strong> (key: <code>message</code>) →{' '}
                <strong>Show Notification</strong>. Every Apple Pay tap now logs automatically and
                shows your updated bank balance!
              </div>
            </li>
          </ol>
        )}

        {/* Copy Sample JSON Payload */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-secondary">
              Sample JSON Request Body
            </span>
            <button
              type="button"
              onClick={() => copyText('json', sampleJsonPayload, 'Sample JSON')}
              className="text-[11px] font-bold text-primary flex items-center gap-1 cursor-pointer"
            >
              {copiedId === 'json' ? (
                <Check className="w-3 h-3 text-success" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedId === 'json' ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
          <pre className="bg-background rounded-xl p-3 text-[11px] font-mono text-foreground overflow-x-auto">
            {sampleJsonPayload}
          </pre>
        </div>
      </div>
    </div>
  )
}
