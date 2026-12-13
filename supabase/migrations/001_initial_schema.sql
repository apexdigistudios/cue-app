create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  preferred_tone text not null default 'smooth_rizz'
    check (preferred_tone in ('smooth_rizz', 'witty', 'direct', 'warm')),
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null
    check (mode in ('chat_rizz', 'screen_qa', 'summarize', 'assistant')),
  title text not null default 'Cue conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.user_devices (
  fcm_token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_usage_logs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  mode text not null
    check (mode in ('chat_rizz', 'screen_qa', 'summarize', 'assistant')),
  provider text not null,
  model text,
  input_characters integer not null default 0,
  output_tokens integer,
  latency_ms integer not null default 0,
  status text not null check (status in ('success', 'error')),
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);
create index if not exists ai_usage_logs_user_created_idx
  on public.ai_usage_logs (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.user_devices enable row level security;
alter table public.ai_usage_logs enable row level security;

create policy "Profiles can be read by their owner"
  on public.profiles for select
  using (auth.uid() = id);
create policy "Profiles can be updated by their owner"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can read their conversations"
  on public.conversations for select
  using (auth.uid() = user_id);
create policy "Users can create their conversations"
  on public.conversations for insert
  with check (auth.uid() = user_id);
create policy "Users can update their conversations"
  on public.conversations for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Users can delete their conversations"
  on public.conversations for delete
  using (auth.uid() = user_id);

create policy "Users can read messages in their conversations"
  on public.messages for select
  using (
    exists (
      select 1
      from public.conversations
      where conversations.id = messages.conversation_id
        and conversations.user_id = auth.uid()
    )
  );
create policy "Users can add messages to their conversations"
  on public.messages for insert
  with check (
    exists (
      select 1
      from public.conversations
      where conversations.id = messages.conversation_id
        and conversations.user_id = auth.uid()
    )
  );
create policy "Users can delete messages in their conversations"
  on public.messages for delete
  using (
    exists (
      select 1
      from public.conversations
      where conversations.id = messages.conversation_id
        and conversations.user_id = auth.uid()
    )
  );

create policy "Users can read their registered devices"
  on public.user_devices for select
  using (auth.uid() = user_id);
create policy "Users can register their own devices"
  on public.user_devices for insert
  with check (auth.uid() = user_id);
create policy "Users can update their own devices"
  on public.user_devices for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Users can remove their own devices"
  on public.user_devices for delete
  using (auth.uid() = user_id);

create policy "Users can read their AI usage"
  on public.ai_usage_logs for select
  using (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
