-- CÃONECT • DIFF 008–011 — Gestão para ONGs
-- Execute no SQL Editor do projeto Supabase usado pelo Cãonect (role postgres).
-- Requer schema.sql, diff-0021-interacoes.sql e diff-0032-adocao-responsavel.sql.
-- Não concede poderes de admin da plataforma para gestores de ONGs.
-- As tabelas institucionais são privadas; o cliente acessa RPCs escopados por organização.

create table if not exists public.caonect_organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 2 and 120),
 created_by uuid not null unique references public.profiles(id),
 created_at timestamptz not null default now()
);

create table if not exists public.caonect_org_members (
 organization_id uuid not null references public.caonect_organizations(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 role text not null check (role in ('manager','editor','viewer')),
 active boolean not null default true,
 joined_at timestamptz not null default now(),
 primary key (organization_id,user_id)
);

create table if not exists public.caonect_org_invites (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.caonect_organizations(id) on delete cascade,
 invited_email text not null,
 role text not null check (role in ('editor','viewer')),
 token_hash text not null unique,
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now() + interval '7 days'),
 accepted_at timestamptz,
 revoked_at timestamptz
);
create index if not exists caonect_org_invites_org_idx on public.caonect_org_invites(organization_id,created_at desc);

create table if not exists public.caonect_org_events (
 id bigint generated always as identity primary key,
 organization_id uuid not null references public.caonect_organizations(id) on delete cascade,
 actor_id uuid references public.profiles(id) on delete set null,
 event_type text not null,
 item_id uuid,
 occurred_at timestamptz not null default now()
);
create index if not exists caonect_org_events_org_idx on public.caonect_org_events(organization_id,occurred_at desc);

-- DIFF 010: etapas internas do funil, separadas do status oficial de adoção.
create table if not exists public.caonect_org_case_stages (
 request_id uuid primary key references public.adoption_requests(id) on delete cascade,
 organization_id uuid not null references public.caonect_organizations(id) on delete cascade,
 stage text not null check (stage in ('screening','interview','visit','waiting','followup_7d','followup_30d','followup_90d','followup_done')),
 internal_note text not null default '' check (length(internal_note)<=1500),
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now()
);
create index if not exists caonect_org_cases_org_idx on public.caonect_org_case_stages(organization_id,updated_at desc);

alter table public.pets add column if not exists organization_id uuid references public.caonect_organizations(id) on delete set null;
create index if not exists caonect_pets_organization_idx on public.pets(organization_id,created_at desc);

alter table public.caonect_organizations enable row level security;
alter table public.caonect_org_members enable row level security;
alter table public.caonect_org_invites enable row level security;
alter table public.caonect_org_events enable row level security;
alter table public.caonect_org_case_stages enable row level security;
revoke all on public.caonect_organizations,public.caonect_org_members,public.caonect_org_invites,public.caonect_org_events,public.caonect_org_case_stages from public,anon,authenticated;
-- Os RPCs SECURITY DEFINER, com search_path vazio, são a única interface institucional.

create or replace function public.caonect_org_guard_pet()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if tg_op='INSERT' then
   if new.organization_id is null then
     select o.id into new.organization_id from public.caonect_organizations o
       where o.created_by=new.owner_id;
   else
     if not exists (select 1 from public.caonect_org_members m
         where m.organization_id=new.organization_id and m.user_id=new.owner_id
           and m.active and m.role in ('manager','editor')) then
       raise exception 'Vínculo da ONG não autorizado' using errcode='42501';
     end if;
   end if;
 elsif new.organization_id is distinct from old.organization_id then
   if old.organization_id is not null or new.owner_id is distinct from auth.uid()
      or new.organization_id is null or not exists (
       select 1 from public.caonect_org_members m
       where m.organization_id=new.organization_id and m.user_id=auth.uid()
         and m.active and m.role in ('manager','editor')
     ) then
       raise exception 'Vínculo institucional não autorizado' using errcode='42501';
   end if;
 end if;
 return new;
end $$;
revoke all on function public.caonect_org_guard_pet() from public,anon,authenticated;
drop trigger if exists caonect_org_pet_guard on public.pets;
create trigger caonect_org_pet_guard before insert or update of organization_id on public.pets
for each row execute function public.caonect_org_guard_pet();

-- Apenas ONGs podem criar instituições; animais já cadastrados pelo criador são vinculados.
create or replace function public.caonect_org_create(p_name text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p
   where p.id=auth.uid() and p.role='ngo') then
   raise exception 'É necessário cadastro de ONG para criar uma instituição' using errcode='42501';
 end if;
 if p_name is null or length(btrim(p_name)) not between 2 and 120 then
   raise exception 'Informe o nome da ONG (2 a 120 caracteres)';
 end if;
 insert into public.caonect_organizations(name,created_by) values(btrim(p_name),auth.uid())
 returning id into v_id;
 insert into public.caonect_org_members(organization_id,user_id,role)
 values(v_id,auth.uid(),'manager');
 update public.pets set organization_id=v_id
 where owner_id=auth.uid() and organization_id is null;
 insert into public.caonect_org_events(organization_id,actor_id,event_type)
 values(v_id,auth.uid(),'organization_created');
 return v_id;
end $$;

-- Lista apenas instituições às quais o usuário pertence. Não expõe outros usuários.
create or replace function public.caonect_org_access()
returns jsonb language plpgsql security definer stable set search_path=''
as $$
begin
 if auth.uid() is null then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
   'id',o.id,'name',o.name,'role',m.role,'created_at',o.created_at
 ) order by o.name)
 from public.caonect_org_members m
 join public.caonect_organizations o on o.id=m.organization_id
 where m.user_id=auth.uid() and m.active),'[]'::jsonb);
end $$;

-- Convite por link pessoal, vinculado a endereço de e-mail verificado.
-- O token aleatório é retornado UMA vez e somente o hash fica na base.
create or replace function public.caonect_org_invite(p_organization_id uuid,p_email text,p_role text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_token uuid := gen_random_uuid();
declare v_email text := lower(btrim(coalesce(p_email,'')));
begin
 if not exists(select 1 from public.caonect_org_members m
    where m.organization_id=p_organization_id and m.user_id=auth.uid()
     and m.role='manager' and m.active) then
   raise exception 'Apenas gestores podem convidar membros' using errcode='42501';
 end if;
 if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
   raise exception 'E-mail inválido';
 end if;
 if p_role not in ('editor','viewer') then raise exception 'Perfil de convite inválido'; end if;
 insert into public.caonect_org_invites
 (organization_id,invited_email,role,token_hash,created_by)
 values(p_organization_id,v_email,p_role,md5(v_token::text),auth.uid());
 insert into public.caonect_org_events(organization_id,actor_id,event_type)
 values(p_organization_id,auth.uid(),'invite_created');
 return v_token;
end $$;

create or replace function public.caonect_org_accept_invite(p_token uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_inv public.caonect_org_invites%rowtype;
declare v_email text;
declare v_confirmed timestamptz;
begin
 if auth.uid() is null then raise exception 'Entre na sua conta para aceitar o convite' using errcode='42501'; end if;
 select lower(email),email_confirmed_at into v_email,v_confirmed from auth.users where id=auth.uid();
 if v_confirmed is null then raise exception 'Confirme seu e-mail antes de aceitar convites' using errcode='42501'; end if;
 select * into v_inv from public.caonect_org_invites
 where token_hash=md5(p_token::text) for update;
 if not found or v_inv.accepted_at is not null or v_inv.revoked_at is not null
      or v_inv.expires_at<=now() or v_email<>v_inv.invited_email then
   raise exception 'Convite inválido, expirado ou destinado a outro e-mail' using errcode='42501';
 end if;
 insert into public.caonect_org_members(organization_id,user_id,role,active)
 values(v_inv.organization_id,auth.uid(),v_inv.role,true)
 on conflict (organization_id,user_id) do update
 set role=case when public.caonect_org_members.role='manager'
          then 'manager' else excluded.role end, active=true;
 update public.caonect_org_invites set accepted_at=now() where id=v_inv.id;
 insert into public.caonect_org_events(organization_id,actor_id,event_type)
 values(v_inv.organization_id,auth.uid(),'invite_accepted');
 return v_inv.organization_id;
end $$;

create or replace function public.caonect_org_revoke_invite(p_organization_id uuid,p_invite_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if not exists(select 1 from public.caonect_org_members where organization_id=p_organization_id
 and user_id=auth.uid() and active and role='manager') then
   raise exception 'Acesso restrito' using errcode='42501';
 end if;
 update public.caonect_org_invites set revoked_at=now()
 where id=p_invite_id and organization_id=p_organization_id and accepted_at is null;
end $$;

create or replace function public.caonect_org_set_member_role(
 p_organization_id uuid,p_user_id uuid,p_role text,p_active boolean default true
)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if p_role not in ('editor','viewer') or p_active is null then raise exception 'Perfil inválido'; end if;
 if not exists(select 1 from public.caonect_org_members where organization_id=p_organization_id
 and user_id=auth.uid() and active and role='manager') then
   raise exception 'Apenas gestores podem alterar permissões' using errcode='42501';
 end if;
 update public.caonect_org_members set role=p_role,active=p_active
 where organization_id=p_organization_id and user_id=p_user_id and role<>'manager';
 if not found then raise exception 'Membro não encontrado ou protegido'; end if;
 insert into public.caonect_org_events(organization_id,actor_id,event_type,item_id)
 values(p_organization_id,auth.uid(),'member_updated',p_user_id);
end $$;

-- Associa animais que um voluntário já tenha cadastrado à ONG, com consentimento do dono.
create or replace function public.caonect_org_attach_own_pet(p_organization_id uuid,p_pet_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if not exists(select 1 from public.caonect_org_members m
 where m.organization_id=p_organization_id and m.user_id=auth.uid()
 and m.active and m.role in ('manager','editor')) then
   raise exception 'Acesso restrito' using errcode='42501';
 end if;
 update public.pets set organization_id=p_organization_id
 where id=p_pet_id and owner_id=auth.uid() and organization_id is null;
 if not found then raise exception 'Animal não encontrado ou já vinculado'; end if;
 insert into public.caonect_org_events(organization_id,actor_id,event_type,item_id)
 values(p_organization_id,auth.uid(),'pet_attached',p_pet_id);
end $$;

-- Segurança: leitura restrita à organização; viewer recebe SOMENTE indicadores agregados.
create or replace function public.caonect_org_dashboard(p_organization_id uuid,p_months integer default 6)
returns jsonb language plpgsql security definer stable set search_path=''
as $$
declare v_role text;
declare v_name text;
declare v_months integer := case when p_months=12 then 12 else 6 end;
declare v_summary jsonb;
declare v_monthly jsonb;
declare v_pets jsonb;
declare v_requests jsonb;
declare v_members jsonb;
declare v_invites jsonb;
begin
 select m.role,o.name into v_role,v_name from public.caonect_org_members m
 join public.caonect_organizations o on o.id=m.organization_id
 where m.organization_id=p_organization_id and m.user_id=auth.uid() and m.active;
 if v_role is null then raise exception 'Acesso não autorizado à ONG' using errcode='42501'; end if;

 select jsonb_build_object(
  'total',(select count(*) from public.pets where organization_id=p_organization_id),
  'available',(select count(*) from public.pets where organization_id=p_organization_id and status='available' and review_status='approved'),
  'reserved',(select count(*) from public.pets where organization_id=p_organization_id and status='reserved'),
  'adopted_declared',(select count(*) from public.pets where organization_id=p_organization_id and status='adopted'),
  'pending_review',(select count(*) from public.pets where organization_id=p_organization_id and review_status='pending'),
  'requests',(select count(*) from public.adoption_requests r join public.pets p on p.id=r.pet_id where p.organization_id=p_organization_id and r.intent='adoption'),
  'pending_requests',(select count(*) from public.adoption_requests r join public.pets p on p.id=r.pet_id where p.organization_id=p_organization_id and r.intent='adoption' and r.status in ('pending','in_review')),
  'completed',(select count(*) from public.adoption_requests r join public.pets p on p.id=r.pet_id where p.organization_id=p_organization_id and r.status='completed'),
  'avg_days',(
    select round(avg(extract(epoch from (r.completed_at-p.created_at))/86400)::numeric,1)
    from public.adoption_requests r join public.pets p on p.id=r.pet_id
    where p.organization_id=p_organization_id and r.status='completed'
      and r.completed_at is not null and r.completed_at>=p.created_at)
 ) into v_summary;

 select coalesce(jsonb_agg(jsonb_build_object(
   'month',to_char(s.first_day,'YYYY-MM'),
   'registered',(select count(*) from public.pets p
     where p.organization_id=p_organization_id
       and p.created_at>=s.first_day and p.created_at<s.first_day+interval '1 month'),
   'requests',(select count(*) from public.adoption_requests r join public.pets p on p.id=r.pet_id
     where p.organization_id=p_organization_id and r.intent='adoption'
       and r.created_at>=s.first_day and r.created_at<s.first_day+interval '1 month'),
   'completed',(select count(*) from public.adoption_requests r join public.pets p on p.id=r.pet_id
     where p.organization_id=p_organization_id and r.status='completed'
       and r.completed_at>=s.first_day and r.completed_at<s.first_day+interval '1 month')
 ) order by s.first_day),'[]'::jsonb) into v_monthly
 from (select (date_trunc('month',now() at time zone 'America/Sao_Paulo')
       - make_interval(months=>g.n))::date as first_day
       from generate_series(0,v_months-1) g(n)) s;

 if v_role in ('manager','editor') then
   select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) into v_pets
   from (select p.id,p.name,p.species,p.city,p.district,p.status,p.review_status,
      p.created_at,p.image_url,
      (select count(*) from public.adoption_requests r where r.pet_id=p.id and r.intent='adoption') as requests
      from public.pets p where p.organization_id=p_organization_id
      order by p.created_at desc limit 200) q;
   select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) into v_requests
   from (select r.id,r.pet_id,p.name as pet_name,pr.display_name as applicant_name,
     r.status,r.intent,r.created_at,r.completed_at,c.stage,c.internal_note,c.updated_at as stage_updated_at,
     exists(select 1 from public.adoption_questionnaires a where a.request_id=r.id) as has_questionnaire
     from public.adoption_requests r join public.pets p on p.id=r.pet_id
     left join public.caonect_org_case_stages c on c.request_id=r.id and c.organization_id=p_organization_id
     left join public.profiles pr on pr.id=r.adopter_id
     where p.organization_id=p_organization_id and r.intent='adoption'
     order by r.created_at desc limit 200) q;
 else
   v_pets:='[]'::jsonb;v_requests:='[]'::jsonb;
 end if;

 if v_role='manager' then
   select coalesce(jsonb_agg(to_jsonb(q) order by q.joined_at),'[]'::jsonb) into v_members
   from (select m.user_id,m.role,m.active,m.joined_at,p.display_name
     from public.caonect_org_members m
     left join public.profiles p on p.id=m.user_id where m.organization_id=p_organization_id) q;
   select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) into v_invites
   from (select i.id,i.invited_email,i.role,i.created_at,i.expires_at,
     i.accepted_at,i.revoked_at
     from public.caonect_org_invites i
     where i.organization_id=p_organization_id order by i.created_at desc limit 50) q;
 else
   v_members:='[]'::jsonb;v_invites:='[]'::jsonb;
 end if;

 return jsonb_build_object(
  'name',v_name,'role',v_role,'months',v_months,'generated_at',now(),
  'summary',v_summary,'monthly',v_monthly,'pets',v_pets,
  'requests',v_requests,'members',v_members,'invites',v_invites
 );
end $$;

-- DIFF 010: controle do funil de adoção pela equipe da instituição.
create or replace function public.caonect_org_set_case_stage(
 p_organization_id uuid,p_request_id uuid,p_stage text,p_note text default ''
)
returns void language plpgsql security definer set search_path=''
as $$
declare v_status text;
begin
 if p_stage not in ('screening','interview','visit','waiting','followup_7d','followup_30d','followup_90d','followup_done') then
   raise exception 'Etapa de acompanhamento inválida';
 end if;
 if p_note is null or length(p_note)>1500 then raise exception 'Observação excede o limite de 1500 caracteres'; end if;
 if not exists(select 1 from public.caonect_org_members where organization_id=p_organization_id
 and user_id=auth.uid() and active and role in ('manager','editor')) then
   raise exception 'Acesso restrito' using errcode='42501';
 end if;
 select r.status into v_status from public.adoption_requests r
 join public.pets p on p.id=r.pet_id
 where r.id=p_request_id and p.organization_id=p_organization_id and r.intent='adoption';
 if not found or v_status in ('rejected','cancelled') then raise exception 'Solicitação não disponível'; end if;
 if p_stage like 'followup_%' and v_status<>'completed' then
   raise exception 'Pós-adoção somente após a conclusão';
 end if;
 if p_stage not like 'followup_%' and v_status='completed' then
   raise exception 'Adoção concluída: utilize uma etapa de acompanhamento';
 end if;
 insert into public.caonect_org_case_stages(request_id,organization_id,stage,internal_note,updated_by)
 values(p_request_id,p_organization_id,p_stage,p_note,auth.uid())
 on conflict (request_id) do update set stage=excluded.stage,
   internal_note=excluded.internal_note,updated_by=auth.uid(),updated_at=now()
 where public.caonect_org_case_stages.organization_id=p_organization_id;
 if not found then raise exception 'Vínculo institucional inconsistente'; end if;
 insert into public.caonect_org_events(organization_id,actor_id,event_type,item_id)
 values(p_organization_id,auth.uid(),'case_stage_changed',p_request_id);
end $$;

create or replace function public.caonect_org_set_request_status(
 p_organization_id uuid,p_request_id uuid,p_status text
)
returns void language plpgsql security definer set search_path=''
as $$
declare v_old text;
declare v_intent text;
begin
 if p_status not in ('pending','in_review','approved','rejected','cancelled') then
   raise exception 'Status inválido';
 end if;
 if not exists(select 1 from public.caonect_org_members where organization_id=p_organization_id
   and user_id=auth.uid() and active and role in ('manager','editor')) then
   raise exception 'Sem permissão para gerenciar adoções' using errcode='42501';
 end if;
 select r.status,r.intent into v_old,v_intent from public.adoption_requests r
 join public.pets p on p.id=r.pet_id where r.id=p_request_id and p.organization_id=p_organization_id
 for update of r;
 if not found or v_intent<>'adoption' then raise exception 'Solicitação não encontrada'; end if;
 if v_old in ('completed','cancelled','rejected') then raise exception 'Solicitação encerrada'; end if;
 if v_old=p_status then return; end if;
 if (v_old='approved' and p_status not in ('rejected','cancelled'))
    or (v_old='pending' and p_status not in ('in_review','approved','rejected','cancelled'))
    or (v_old='in_review' and p_status not in ('approved','rejected','cancelled')) then
   raise exception 'Transição de status não permitida';
 end if;
 update public.adoption_requests set status=p_status where id=p_request_id;
 insert into public.caonect_org_events(organization_id,actor_id,event_type,item_id)
 values(p_organization_id,auth.uid(),'adoption_status_changed',p_request_id);
end $$;

create or replace function public.caonect_org_complete_adoption(p_organization_id uuid,p_request_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_rec public.adoption_requests%rowtype;
declare v_pet_status text;
begin
 if not exists(select 1 from public.caonect_org_members where organization_id=p_organization_id
   and user_id=auth.uid() and active and role in ('manager','editor')) then
   raise exception 'Sem permissão para concluir adoção' using errcode='42501';
 end if;
 select r.* into v_rec from public.adoption_requests r
 join public.pets p on p.id=r.pet_id
 where r.id=p_request_id and p.organization_id=p_organization_id for update of r;
 if not found or v_rec.intent<>'adoption' or v_rec.status<>'approved' then
   raise exception 'A adoção deve estar aprovada antes da conclusão';
 end if;
 if not exists(select 1 from public.adoption_questionnaires q where q.request_id=v_rec.id) then
   raise exception 'Questionário obrigatório não encontrado';
 end if;
 select status into v_pet_status from public.pets where id=v_rec.pet_id for update;
 if v_pet_status not in ('available','reserved') then raise exception 'Animal não disponível'; end if;
 perform set_config('caonect.finalizing_adoption','yes',true);
 update public.pets set status='adopted' where id=v_rec.pet_id;
 update public.adoption_requests set status='completed',completed_at=now() where id=v_rec.id;
 update public.adoption_requests set status='rejected'
 where pet_id=v_rec.pet_id and id<>v_rec.id and status in ('pending','in_review','approved');
 perform set_config('caonect.finalizing_adoption','',true);
 insert into public.caonect_org_events(organization_id,actor_id,event_type,item_id)
 values(p_organization_id,auth.uid(),'adoption_completed',p_request_id);
end $$;

create or replace function public.caonect_org_set_pet_status(
 p_organization_id uuid,p_pet_id uuid,p_status text
)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if p_status not in ('available','reserved') then
   raise exception 'Para concluir uma adoção, utilize a solicitação aprovada';
 end if;
 if not exists(select 1 from public.caonect_org_members where organization_id=p_organization_id
   and user_id=auth.uid() and active and role in ('manager','editor')) then
   raise exception 'Sem permissão para gerenciar animais' using errcode='42501';
 end if;
 update public.pets set status=p_status where id=p_pet_id and organization_id=p_organization_id
   and status<>'adopted';
 if not found then raise exception 'Animal não encontrado ou já adotado'; end if;
 insert into public.caonect_org_events(organization_id,actor_id,event_type,item_id)
 values(p_organization_id,auth.uid(),'pet_status_changed',p_pet_id);
end $$;

-- A única superfície pública da gestão: RPCs autenticados.
revoke all on function public.caonect_org_create(text) from public,anon,authenticated;
revoke all on function public.caonect_org_access() from public,anon,authenticated;
revoke all on function public.caonect_org_invite(uuid,text,text) from public,anon,authenticated;
revoke all on function public.caonect_org_accept_invite(uuid) from public,anon,authenticated;
revoke all on function public.caonect_org_revoke_invite(uuid,uuid) from public,anon,authenticated;
revoke all on function public.caonect_org_set_member_role(uuid,uuid,text,boolean) from public,anon,authenticated;
revoke all on function public.caonect_org_attach_own_pet(uuid,uuid) from public,anon,authenticated;
revoke all on function public.caonect_org_dashboard(uuid,integer) from public,anon,authenticated;
revoke all on function public.caonect_org_set_request_status(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.caonect_org_complete_adoption(uuid,uuid) from public,anon,authenticated;
revoke all on function public.caonect_org_set_pet_status(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.caonect_org_set_case_stage(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.caonect_org_create(text) to authenticated;
grant execute on function public.caonect_org_access() to authenticated;
grant execute on function public.caonect_org_invite(uuid,text,text) to authenticated;
grant execute on function public.caonect_org_accept_invite(uuid) to authenticated;
grant execute on function public.caonect_org_revoke_invite(uuid,uuid) to authenticated;
grant execute on function public.caonect_org_set_member_role(uuid,uuid,text,boolean) to authenticated;
grant execute on function public.caonect_org_attach_own_pet(uuid,uuid) to authenticated;
grant execute on function public.caonect_org_dashboard(uuid,integer) to authenticated;
grant execute on function public.caonect_org_set_request_status(uuid,uuid,text) to authenticated;
grant execute on function public.caonect_org_complete_adoption(uuid,uuid) to authenticated;
grant execute on function public.caonect_org_set_pet_status(uuid,uuid,text) to authenticated;
grant execute on function public.caonect_org_set_case_stage(uuid,uuid,text,text) to authenticated;

-- IMPORTANTE: antes de convidar voluntários, instale esta migração.
-- Ela não transforma nenhuma ONG em administradora global.
