-- CÃONECT • DIFF 018 — Diretório de Parceiros e Solicitações
-- Operação gratuita neste DIFF. Cupons, cobrança e comissões NÃO estão aqui.
-- Cada solicitação é privada e somente um administrador legítimo publica um parceiro.

create table if not exists public.caonect_partner_requests (
 id uuid primary key default gen_random_uuid(),
 business_name text not null check (length(btrim(business_name)) between 3 and 120),
 category text not null check (category in ('veterinaria','banho_tosa','pet_shop','adestramento','hospedagem','pet_sitter','fotografia','outros')),
 city text not null check (city in ('Brasília','Fernandópolis')),
 district text not null check (length(btrim(district)) between 2 and 100),
 address text not null default '' check (length(address)<=180),
 contact_name text not null check (length(btrim(contact_name)) between 2 and 100),
 contact_email text not null check (length(contact_email) between 5 and 200),
 contact_whatsapp text not null check (length(contact_whatsapp) between 10 and 20),
 business_cnpj text not null default '' check (length(business_cnpj)<=20),
 description text not null check (length(btrim(description)) between 15 and 1500),
 instagram text not null default '' check (length(instagram)<=150),
 website text not null default '' check (length(website)<=350),
 agreed_to_processing boolean not null default false check (agreed_to_processing),
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 admin_note text not null default '' check (length(admin_note)<=1500),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 partner_id uuid,
 created_at timestamptz not null default now()
);
create index if not exists caonect_partner_requests_status_idx
 on public.caonect_partner_requests(status,created_at desc);
create index if not exists caonect_partner_requests_email_idx
 on public.caonect_partner_requests(lower(contact_email),created_at desc);

create table if not exists public.caonect_partners (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 3 and 120),
 category text not null check (category in ('veterinaria','banho_tosa','pet_shop','adestramento','hospedagem','pet_sitter','fotografia','outros')),
 city text not null check (city in ('Brasília','Fernandópolis')),
 district text not null check (length(btrim(district)) between 2 and 100),
 address text not null default '' check (length(address)<=180),
 description text not null check (length(btrim(description)) between 15 and 1500),
 whatsapp text not null default '' check (length(whatsapp)<=20),
 website text not null default '' check (length(website)<=350),
 instagram text not null default '' check (length(instagram)<=150),
 image_url text not null default '' check (length(image_url)<=800),
 is_active boolean not null default true,
 created_by uuid not null references auth.users(id),
 source_request_id uuid unique references public.caonect_partner_requests(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists caonect_partners_public_idx
 on public.caonect_partners(city,category) where is_active;
alter table public.caonect_partner_requests
 add constraint caonect_requests_partner_fk foreign key (partner_id) references public.caonect_partners(id);

alter table public.caonect_partner_requests enable row level security;
alter table public.caonect_partners enable row level security;
revoke all on public.caonect_partner_requests,public.caonect_partners from PUBLIC,anon,authenticated;
-- RPCs e autenticação no servidor substituem políticas de acesso direto.

create or replace function public.caonect_partner_request(p_form jsonb)
returns uuid language plpgsql security definer set search_path=''
as $request$
declare
 v_name text := btrim(coalesce(p_form->>'business_name',''));
 v_category text := btrim(coalesce(p_form->>'category',''));
 v_city text := btrim(coalesce(p_form->>'city',''));
 v_district text := btrim(coalesce(p_form->>'district',''));
 v_address text := btrim(coalesce(p_form->>'address',''));
 v_contact text := btrim(coalesce(p_form->>'contact_name',''));
 v_email text := lower(btrim(coalesce(p_form->>'contact_email','')));
 v_phone text := regexp_replace(coalesce(p_form->>'contact_whatsapp',''),'[^0-9]','','g');
 v_cnpj text := regexp_replace(coalesce(p_form->>'business_cnpj',''),'[^0-9]','','g');
 v_desc text := btrim(coalesce(p_form->>'description',''));
 v_insta text := btrim(coalesce(p_form->>'instagram',''));
 v_website text := btrim(coalesce(p_form->>'website',''));
 v_id uuid;
begin
 if p_form is null or jsonb_typeof(p_form)<>'object' then raise exception 'Formulário inválido.'; end if;
 if coalesce(p_form->>'website_confirm','')<>'' then raise exception 'Não foi possível receber esta solicitação.'; end if;
 if coalesce(p_form->>'agreed_to_processing','false')<>'true' then raise exception 'É necessário aceitar a finalidade do contato.'; end if;
 if length(v_name) not between 3 and 120 or v_category not in
 ('veterinaria','banho_tosa','pet_shop','adestramento','hospedagem','pet_sitter','fotografia','outros')
 or v_city not in ('Brasília','Fernandópolis') or length(v_district) not between 2 and 100
 or length(v_contact) not between 2 and 100 or length(v_desc) not between 15 and 1500
 or length(v_address)>180 or length(v_insta)>150 or length(v_website)>350
 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or length(v_email)>200 or length(v_phone) not between 10 and 13
 or (length(v_cnpj) not in (0,14)) then
  raise exception 'Revise os dados: nome, categoria, região, e-mail, WhatsApp e descrição.';
 end if;
 if v_website<>'' and v_website !~* '^https?://[^[:space:]]+[.][^[:space:]]+$' then
  raise exception 'O site precisa ser um endereço HTTP ou HTTPS válido.';
 end if;
 if (select count(*) from public.caonect_partner_requests where created_at>=now()-interval '24 hours')>=120 then
  raise exception 'Limite temporário de solicitações atingido. Tente novamente em outro momento.';
 end if;
 if exists(select 1 from public.caonect_partner_requests
  where lower(contact_email)=v_email and created_at>=now()-interval '24 hours') then
  raise exception 'Já recebemos uma solicitação deste e-mail nas últimas 24 horas.';
 end if;
 insert into public.caonect_partner_requests
 (business_name,category,city,district,address,contact_name,contact_email,contact_whatsapp,
  business_cnpj,description,instagram,website,agreed_to_processing)
 values (v_name,v_category,v_city,v_district,v_address,v_contact,v_email,v_phone,
  v_cnpj,v_desc,v_insta,v_website,true)
 returning id into v_id;
 return v_id;
end;
$request$;

create or replace function public.caonect_partners_public(
 p_city text default null, p_category text default null
) returns jsonb language plpgsql stable security definer set search_path=''
as $list$
begin
 return coalesce((
  select jsonb_agg(to_jsonb(q) order by q.name)
  from (
   select id,name,category,city,district,address,description,
    whatsapp,website,instagram,image_url,created_at
   from public.caonect_partners
   where is_active
    and (p_city is null or p_city='' or city=p_city)
    and (p_category is null or p_category='' or category=p_category)
   order by name limit 150
  ) q
 ),'[]'::jsonb);
end;
$list$;

create or replace function public.caonect_partners_admin()
returns jsonb language plpgsql stable security definer set search_path=''
as $adminlist$
begin
 if auth.uid() is null or not public.caonect_admin_is_admin() then
  raise exception 'Acesso restrito à administração.' using errcode='42501';
 end if;
 return jsonb_build_object(
  'requests',coalesce((
    select jsonb_agg(to_jsonb(q) order by q.created_at desc)
    from (select id,business_name,category,city,district,address,contact_name,
       contact_email,contact_whatsapp,business_cnpj,description,instagram,website,
       status,admin_note,reviewed_at,partner_id,created_at
      from public.caonect_partner_requests order by created_at desc limit 200) q
  ),'[]'::jsonb),
  'partners',coalesce((
    select jsonb_agg(to_jsonb(p) order by p.name)
    from (select id,name,category,city,district,address,description,whatsapp,website,
      instagram,image_url,is_active,created_at,updated_at
      from public.caonect_partners order by name limit 200) p
  ),'[]'::jsonb)
 );
end;
$adminlist$;

create or replace function public.caonect_partner_review(
 p_request_id uuid,p_approve boolean,p_note text
) returns uuid language plpgsql security definer set search_path=''
as $review$
declare v_request public.caonect_partner_requests%rowtype; v_partner uuid;
begin
 if auth.uid() is null or not public.caonect_admin_is_admin() then
  raise exception 'Acesso restrito à administração.' using errcode='42501';
 end if;
 if p_request_id is null or p_approve is null or length(btrim(coalesce(p_note,''))) not between 10 and 1500 then
  raise exception 'Informe uma justificativa de 10 a 1500 caracteres.';
 end if;
 select * into v_request from public.caonect_partner_requests
 where id=p_request_id for update;
 if not found or v_request.status<>'pending' then raise exception 'Solicitação não encontrada ou já analisada.'; end if;
 if p_approve then
  insert into public.caonect_partners
   (name,category,city,district,address,description,whatsapp,website,instagram,created_by,source_request_id)
  values (v_request.business_name,v_request.category,v_request.city,v_request.district,
    v_request.address,v_request.description,v_request.contact_whatsapp,v_request.website,
    v_request.instagram,auth.uid(),v_request.id)
  returning id into v_partner;
 end if;
 update public.caonect_partner_requests set
  status=case when p_approve then 'approved' else 'rejected' end,
  admin_note=btrim(p_note), reviewed_by=auth.uid(), reviewed_at=now(), partner_id=v_partner
 where id=p_request_id;
 return v_partner;
end;
$review$;

create or replace function public.caonect_partner_save(p_id uuid,p_data jsonb)
returns uuid language plpgsql security definer set search_path=''
as $save$
declare
 v_id uuid;
 v_name text:=btrim(coalesce(p_data->>'name',''));
 v_category text:=btrim(coalesce(p_data->>'category',''));
 v_city text:=btrim(coalesce(p_data->>'city',''));
 v_district text:=btrim(coalesce(p_data->>'district',''));
 v_address text:=btrim(coalesce(p_data->>'address',''));
 v_description text:=btrim(coalesce(p_data->>'description',''));
 v_whatsapp text:=regexp_replace(coalesce(p_data->>'whatsapp',''),'[^0-9]','','g');
 v_website text:=btrim(coalesce(p_data->>'website',''));
 v_instagram text:=btrim(coalesce(p_data->>'instagram',''));
 v_image text:=btrim(coalesce(p_data->>'image_url',''));
 v_active boolean;
begin
 if auth.uid() is null or not public.caonect_admin_is_admin() then
  raise exception 'Acesso restrito à administração.' using errcode='42501';
 end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' then raise exception 'Cadastro inválido.'; end if;
 if p_data ? 'is_active' and jsonb_typeof(p_data->'is_active')<>'boolean' then raise exception 'Status inválido.'; end if;
 v_active:=coalesce((p_data->>'is_active')::boolean,true);
 if length(v_name) not between 3 and 120 or v_category not in
 ('veterinaria','banho_tosa','pet_shop','adestramento','hospedagem','pet_sitter','fotografia','outros')
 or v_city not in ('Brasília','Fernandópolis') or length(v_district) not between 2 and 100
 or length(v_description) not between 15 and 1500 or length(v_address)>180
 or length(v_website)>350 or length(v_instagram)>150 or length(v_image)>800
 or (v_whatsapp<>'' and length(v_whatsapp) not between 10 and 13) then
  raise exception 'Revise os dados obrigatórios e os limites dos campos.';
 end if;
 if (v_website<>'' and v_website !~* '^https?://[^[:space:]]+[.][^[:space:]]+$')
  or (v_image<>'' and v_image !~* '^https://[^[:space:]]+[.][^[:space:]]+$') then
  raise exception 'Site e imagem devem usar URL segura (HTTPS para imagem).';
 end if;
 if p_id is null then
  insert into public.caonect_partners
   (name,category,city,district,address,description,whatsapp,website,instagram,image_url,is_active,created_by)
  values (v_name,v_category,v_city,v_district,v_address,v_description,v_whatsapp,v_website,
          v_instagram,v_image,v_active,auth.uid())
  returning id into v_id;
 else
  update public.caonect_partners set
   name=v_name,category=v_category,city=v_city,district=v_district,address=v_address,
   description=v_description,whatsapp=v_whatsapp,website=v_website,
   instagram=v_instagram,image_url=v_image,is_active=v_active,updated_at=now()
  where id=p_id returning id into v_id;
  if v_id is null then raise exception 'Parceiro não encontrado.'; end if;
 end if;
 return v_id;
end;
$save$;

revoke all on function public.caonect_partner_request(jsonb) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_partners_public(text,text) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_partners_admin() from PUBLIC,anon,authenticated;
revoke all on function public.caonect_partner_review(uuid,boolean,text) from PUBLIC,anon,authenticated;
revoke all on function public.caonect_partner_save(uuid,jsonb) from PUBLIC,anon,authenticated;
grant execute on function public.caonect_partner_request(jsonb) to anon,authenticated;
grant execute on function public.caonect_partners_public(text,text) to anon,authenticated;
grant execute on function public.caonect_partners_admin() to authenticated;
grant execute on function public.caonect_partner_review(uuid,boolean,text) to authenticated;
grant execute on function public.caonect_partner_save(uuid,jsonb) to authenticated;
