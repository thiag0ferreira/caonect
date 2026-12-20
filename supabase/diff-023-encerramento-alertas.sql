-- Cãonect DIFF 023 — Encerramento de atendimentos, novo protocolo e alertas
-- Preserva integralmente conversas e mensagens existentes.
-- Um usuário pode ter múltiplos atendimentos no histórico, mas apenas um aberto.
alter table public.caonect_support_threads
 add column if not exists status text not null default 'open'
 check (status in ('open','closed'));
alter table public.caonect_support_threads
 add column if not exists closed_at timestamptz;
alter table public.caonect_support_threads
 add column if not exists closed_by uuid references auth.users(id);
alter table public.caonect_support_threads
 drop constraint if exists caonect_support_threads_recipient_id_key;
create unique index if not exists caonect_support_one_open_per_user
 on public.caonect_support_threads(recipient_id) where status='open';
create index if not exists caonect_support_threads_user_history
 on public.caonect_support_threads(recipient_id,created_at desc);

-- Mensagens já enviadas permanecem associadas ao mesmo atendimento.
-- Mensagem nova numa conversa encerrada só após "Novo atendimento" explícito.
create or replace function public.caonect_support_send(
 p_recipient uuid,p_body text
) returns uuid
language plpgsql security definer set search_path=''
as $ca_send$
declare
 v_actor uuid:=auth.uid();
 v_admin boolean;
 v_target uuid;
 v_thread uuid;
 v_kind text;
 v_recent integer;
begin
 if v_actor is null then raise exception 'Entre na sua conta para enviar mensagens.' using errcode='42501'; end if;
 v_admin:=public.caonect_admin_is_admin();
 v_target:=case when v_admin then p_recipient else v_actor end;
 v_kind:=case when v_admin then 'admin' else 'user' end;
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
 where sender_id=v_actor and created_at>now()-interval '10 minutes';
 if v_recent >= (case when v_admin then 20 else 8 end) then
  raise exception 'Limite temporário de mensagens atingido. Tente novamente mais tarde.';
 end if;
 select id into v_thread from public.caonect_support_threads
 where recipient_id=v_target and status='open' for update;
 if v_thread is null then
  if exists(select 1 from public.caonect_support_threads where recipient_id=v_target) then
    raise exception 'Atendimento encerrado. Selecione Novo atendimento antes de enviar outra mensagem.';
  end if;
  insert into public.caonect_support_threads(recipient_id,created_by)
  values(v_target,v_actor)
  on conflict (recipient_id) where status='open'
  do update set updated_at=now()
  returning id into v_thread;
 end if;
 -- Não permitir envio para atendimento encerrado por outra sessão.
 if not exists(select 1 from public.caonect_support_threads
 where id=v_thread and status='open') then
  raise exception 'Este atendimento já foi encerrado.';
 end if;
 insert into public.caonect_support_messages(thread_id,sender_id,sender_kind,body)
 values(v_thread,v_actor,v_kind,btrim(p_body));
 update public.caonect_support_threads set updated_at=now() where id=v_thread;
 return v_thread;
end;
$ca_send$;

create or replace function public.caonect_support_start(p_recipient uuid default null)
returns uuid language plpgsql security definer set search_path=''
as $ca_start$
declare v_actor uuid:=auth.uid();v_admin boolean;v_target uuid;v_id uuid;
begin
 if v_actor is null then raise exception 'Entre na sua conta.' using errcode='42501'; end if;
 v_admin:=public.caonect_admin_is_admin();
 v_target:=case when v_admin then p_recipient else v_actor end;
 if (not v_admin and p_recipient is not null and p_recipient<>v_actor)
  or v_target is null or (v_admin and v_target=v_actor) then
  raise exception 'Destinatário não autorizado.' using errcode='42501';
 end if;
 if not exists(select 1 from public.profiles where id=v_target) then
  raise exception 'Usuário não encontrado.';
 end if;
 insert into public.caonect_support_threads(recipient_id,created_by)
 values(v_target,v_actor)
 on conflict (recipient_id) where status='open'
 do update set updated_at=public.caonect_support_threads.updated_at
 returning id into v_id;
 return v_id;
end;
$ca_start$;

create or replace function public.caonect_support_close(
 p_thread_id uuid
) returns void language plpgsql security definer set search_path=''
as $ca_close$
begin
 if auth.uid() is null or not public.caonect_admin_is_admin() then
  raise exception 'Somente a administração pode encerrar atendimentos.' using errcode='42501';
 end if;
 update public.caonect_support_threads
 set status='closed',closed_at=now(),closed_by=auth.uid(),updated_at=now()
 where id=p_thread_id and status='open';
 if not found then raise exception 'Conversa inexistente ou já encerrada.';end if;
end;
$ca_close$;

create or replace function public.caonect_support_list()
returns jsonb language plpgsql stable security definer set search_path=''
as $ca_list$
declare v_actor uuid:=auth.uid();v_admin boolean;
begin
 if v_actor is null then raise exception 'Usuário não autenticado.' using errcode='42501'; end if;
 v_admin:=public.caonect_admin_is_admin();
 return coalesce((
  select jsonb_agg(to_jsonb(q) order by q.updated_at desc)
  from (
   select th.id,th.recipient_id,p.display_name,p.role,p.city,p.district,
    th.status,th.created_at,th.updated_at,th.closed_at,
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
  ) q
 ),'[]'::jsonb);
end;
$ca_list$;

-- Mantém a RPC antiga disponível enquanto o frontend é publicado.
-- Prioriza atendimento aberto e só então o histórico mais recente.
create or replace function public.caonect_support_open(p_recipient uuid default null)
returns jsonb language plpgsql security definer set search_path=''
as $ca_open$
declare
 v_actor uuid:=auth.uid();v_admin boolean;v_target uuid;
 v_thread uuid;v_status text;v_closed timestamptz;v_name text;v_msgs jsonb;
begin
 if v_actor is null then raise exception 'Acesso restrito.' using errcode='42501';end if;
 v_admin:=public.caonect_admin_is_admin();
 v_target:=case when v_admin and p_recipient is not null then p_recipient else v_actor end;
 if not v_admin and p_recipient is not null and p_recipient<>v_actor then
  raise exception 'Conversa não autorizada.' using errcode='42501';
 end if;
 select display_name into v_name from public.profiles where id=v_target;
 if not found then raise exception 'Usuário não encontrado.';end if;
 select id,status,closed_at into v_thread,v_status,v_closed
 from public.caonect_support_threads
 where recipient_id=v_target
 order by (status='open') desc,updated_at desc limit 1;
 if v_thread is null then
  return jsonb_build_object('recipient_id',v_target,'name',v_name,
   'thread_id',null,'status','none','closed_at',null,'messages','[]'::jsonb);
 end if;
 update public.caonect_support_messages set read_at=now()
 where thread_id=v_thread and read_at is null
  and sender_kind=case when v_admin then 'user' else 'admin' end;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb)
 into v_msgs
 from (select id,sender_kind,body,created_at,read_at
  from public.caonect_support_messages where thread_id=v_thread
  order by id desc limit 200) q;
 return jsonb_build_object('recipient_id',v_target,'name',v_name,
 'thread_id',v_thread,'status',v_status,'closed_at',v_closed,'messages',v_msgs);
end;
$ca_open$;

create or replace function public.caonect_support_open_thread(p_thread_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $ca_thread$
declare v_actor uuid:=auth.uid();v_admin boolean;v_thread public.caonect_support_threads%rowtype;
 v_msgs jsonb;v_name text;
begin
 if v_actor is null then raise exception 'Acesso restrito.' using errcode='42501';end if;
 v_admin:=public.caonect_admin_is_admin();
 select * into v_thread from public.caonect_support_threads
 where id=p_thread_id and (v_admin or recipient_id=v_actor);
 if not found then raise exception 'Atendimento não encontrado ou sem autorização.' using errcode='42501';end if;
 select display_name into v_name from public.profiles where id=v_thread.recipient_id;
 update public.caonect_support_messages set read_at=now()
 where thread_id=v_thread.id and read_at is null
 and sender_kind=case when v_admin then 'user' else 'admin' end;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb)
 into v_msgs
 from (select id,sender_kind,body,created_at,read_at
  from public.caonect_support_messages where thread_id=v_thread.id
  order by id desc limit 200) q;
 return jsonb_build_object('recipient_id',v_thread.recipient_id,
 'name',v_name,'thread_id',v_thread.id,'status',v_thread.status,
 'closed_at',v_thread.closed_at,'messages',v_msgs);
end;
$ca_thread$;

-- Snapshot limitado ao próprio usuário. Permite aviso sem entregar texto privado.
create or replace function public.caonect_support_notification_snapshot()
returns jsonb language plpgsql stable security definer set search_path=''
as $ca_notify$
declare v_actor uuid:=auth.uid();v_admin boolean;v_unread int;v_latest bigint;
begin
 if v_actor is null then return jsonb_build_object('unread',0,'latest_id',0);end if;
 v_admin:=public.caonect_admin_is_admin();
 select count(*)::int,coalesce(max(m.id),0)
 into v_unread,v_latest
 from public.caonect_support_messages m
 join public.caonect_support_threads t on t.id=m.thread_id
 where m.read_at is null and m.sender_kind=case when v_admin then 'user' else 'admin' end
 and (v_admin or t.recipient_id=v_actor);
 return jsonb_build_object('unread',v_unread,'latest_id',v_latest);
end;
$ca_notify$;

revoke all on function public.caonect_support_start(uuid) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_support_close(uuid) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_support_open_thread(uuid) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_support_notification_snapshot() from PUBLIC,anon,authenticated;
grant execute on function public.caonect_support_start(uuid) to authenticated;
grant execute on function public.caonect_support_close(uuid) to authenticated;
grant execute on function public.caonect_support_open_thread(uuid) to authenticated;
grant execute on function public.caonect_support_notification_snapshot() to authenticated;
-- As RPCs antigas conservam os GRANTs autenticados de DIFF 016.
-- Nenhuma tabela tem SELECT/UPDATE/DELETE concedidos ao cliente.
