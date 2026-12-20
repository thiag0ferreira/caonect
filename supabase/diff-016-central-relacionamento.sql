-- DIFF 016 — Central de Relacionamento Cãonect
-- Mensagens institucionais, sem e-mail/telefone do usuário e sem acesso cruzado.
-- Admin é sempre verificado em caonect_private.admins pela função existente.
-- Tabelas privadas à API: RPCs autenticadas são a única interface.
create table if not exists public.caonect_support_threads (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null unique references public.profiles(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists caonect_support_threads_updated_idx
 on public.caonect_support_threads(updated_at desc);

create table if not exists public.caonect_support_messages (
 id bigint generated always as identity primary key,
 thread_id uuid not null references public.caonect_support_threads(id) on delete cascade,
 sender_id uuid not null references auth.users(id),
 sender_kind text not null check (sender_kind in ('admin','user')),
 body text not null check (length(btrim(body)) between 2 and 2000),
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index if not exists caonect_support_messages_thread_idx
 on public.caonect_support_messages(thread_id,created_at desc);
create index if not exists caonect_support_messages_unread_idx
 on public.caonect_support_messages(thread_id,sender_kind)
 where read_at is null;

alter table public.caonect_support_threads enable row level security;
alter table public.caonect_support_messages enable row level security;
revoke all on public.caonect_support_threads,public.caonect_support_messages
 from PUBLIC,anon,authenticated;
-- Nenhuma política de leitura/escrita aberta nas tabelas.
-- Apenas funções SECURITY DEFINER verificam identidade e escopo.

create or replace function public.caonect_support_send(
 p_recipient uuid, p_body text
) returns uuid
language plpgsql security definer set search_path=''
as $func1$
declare
 v_actor uuid := auth.uid();
 v_admin boolean;
 v_target uuid;
 v_thread uuid;
 v_kind text;
 v_recent integer;
begin
 if v_actor is null then
  raise exception 'Entre na sua conta para enviar mensagens.' using errcode='42501';
 end if;
 v_admin := public.caonect_admin_is_admin();
 v_target := case when v_admin then p_recipient else v_actor end;
 v_kind := case when v_admin then 'admin' else 'user' end;
 if (not v_admin and p_recipient is not null and p_recipient<>v_actor)
     or v_target is null or (v_admin and v_target=v_actor) then
  raise exception 'Destinatário não autorizado.' using errcode='42501';
 end if;
 if p_body is null or length(btrim(p_body)) not between 2 and 2000 then
  raise exception 'Mensagem deve ter de 2 a 2000 caracteres.';
 end if;
 if not exists(select 1 from public.profiles where id=v_target) then
  raise exception 'Conta de destino não encontrada.';
 end if;
 select count(*)::int into v_recent from public.caonect_support_messages
 where sender_id=v_actor and created_at > now()-interval '10 minutes';
 if v_recent >= (case when v_admin then 20 else 8 end) then
  raise exception 'Limite temporário de mensagens atingido. Tente novamente mais tarde.';
 end if;
 insert into public.caonect_support_threads(recipient_id,created_by)
 values(v_target,v_actor)
 on conflict (recipient_id) do update set updated_at=now()
 returning id into v_thread;
 insert into public.caonect_support_messages(thread_id,sender_id,sender_kind,body)
 values(v_thread,v_actor,v_kind,btrim(p_body));
 update public.caonect_support_threads set updated_at=now() where id=v_thread;
 return v_thread;
end; $func1$;

create or replace function public.caonect_support_unread_count()
returns integer
language plpgsql stable security definer set search_path=''
as $func2$
declare v_actor uuid:=auth.uid();
begin
 if v_actor is null then return 0; end if;
 if public.caonect_admin_is_admin() then
  return (select count(*)::int from public.caonect_support_messages m
          where m.sender_kind='user' and m.read_at is null);
 end if;
 return (select count(*)::int
         from public.caonect_support_messages m
         join public.caonect_support_threads t on t.id=m.thread_id
         where t.recipient_id=v_actor and m.sender_kind='admin' and m.read_at is null);
end; $func2$;

create or replace function public.caonect_support_list()
returns jsonb
language plpgsql stable security definer set search_path=''
as $func3$
declare v_actor uuid:=auth.uid(); v_admin boolean;
begin
 if v_actor is null then
  raise exception 'Acesso restrito a usuários autenticados.' using errcode='42501';
 end if;
 v_admin:=public.caonect_admin_is_admin();
 return coalesce((
  select jsonb_agg(to_jsonb(t) order by t.updated_at desc)
  from (
   select th.id,th.recipient_id,p.display_name,p.role,p.city,p.district,
     th.updated_at,
     (select left(m.body,160) from public.caonect_support_messages m
      where m.thread_id=th.id order by m.id desc limit 1) as preview,
     (select m.sender_kind from public.caonect_support_messages m
      where m.thread_id=th.id order by m.id desc limit 1) as last_sender,
     (select count(*)::int from public.caonect_support_messages m
      where m.thread_id=th.id and m.read_at is null
      and m.sender_kind=case when v_admin then 'user' else 'admin' end) as unread
   from public.caonect_support_threads th
   join public.profiles p on p.id=th.recipient_id
   where v_admin or th.recipient_id=v_actor
   order by th.updated_at desc limit 100
  ) t
 ),'[]'::jsonb);
end; $func3$;

create or replace function public.caonect_support_open(p_recipient uuid default null)
returns jsonb
language plpgsql security definer set search_path=''
as $func4$
declare
 v_actor uuid:=auth.uid();
 v_admin boolean;
 v_target uuid;
 v_thread uuid;
 v_messages jsonb;
 v_name text;
begin
 if v_actor is null then
  raise exception 'Acesso restrito a usuários autenticados.' using errcode='42501';
 end if;
 v_admin:=public.caonect_admin_is_admin();
 v_target:=case when v_admin and p_recipient is not null then p_recipient else v_actor end;
 if not v_admin and p_recipient is not null and p_recipient<>v_actor then
  raise exception 'Conversa não autorizada.' using errcode='42501';
 end if;
 select display_name into v_name from public.profiles where id=v_target;
 if not found then raise exception 'Usuário não encontrado.'; end if;
 select id into v_thread from public.caonect_support_threads where recipient_id=v_target;
 if v_thread is null then
  return jsonb_build_object('recipient_id',v_target,'name',v_name,'messages','[]'::jsonb);
 end if;
 update public.caonect_support_messages m
 set read_at=now()
 where m.thread_id=v_thread and m.read_at is null
   and m.sender_kind=case when v_admin then 'user' else 'admin' end;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id asc),'[]'::jsonb)
 into v_messages
 from (
  select m.id,m.sender_kind,m.body,m.created_at,m.read_at
  from public.caonect_support_messages m where m.thread_id=v_thread
  order by m.id desc limit 200
 ) q;
 return jsonb_build_object('recipient_id',v_target,'name',v_name,'messages',v_messages);
end; $func4$;

revoke all on function public.caonect_support_send(uuid,text) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_support_unread_count() from PUBLIC,anon,authenticated;
revoke all on function public.caonect_support_list() from PUBLIC,anon,authenticated;
revoke all on function public.caonect_support_open(uuid) from PUBLIC,anon,authenticated;
grant execute on function public.caonect_support_send(uuid,text) to authenticated;
grant execute on function public.caonect_support_unread_count() to authenticated;
grant execute on function public.caonect_support_list() to authenticated;
grant execute on function public.caonect_support_open(uuid) to authenticated;
