import {useCallback,useEffect,useMemo,useState} from 'react'
import type {User} from '@supabase/supabase-js'
import {BarChart3,Building2,CheckCircle2,ClipboardList,Download,FileText,HeartHandshake,Link2,LockKeyhole,Mail,MessageCircle,PawPrint,RefreshCw,ShieldCheck,UserPlus,Users} from 'lucide-react'
import {supabase} from './supabase'
import './orgManagement.css'

type Role='manager'|'editor'|'viewer'
type Org={id:string;name:string;role:Role;created_at:string}
type Summary={total:number;available:number;reserved:number;adopted_declared:number;pending_review:number;requests:number;pending_requests:number;completed:number;avg_days:number|null}
type Month={month:string;registered:number;requests:number;completed:number}
type Pet={id:string;name:string;species:string;city:string;district:string;status:string;review_status:string;created_at:string;image_url:string|null;requests:number}
type Request={id:string;pet_id:string;pet_name:string;applicant_name:string|null;status:string;intent:string;created_at:string;completed_at:string|null;has_questionnaire:boolean;stage:string|null;internal_note:string|null;stage_updated_at:string|null}
type Member={user_id:string;display_name:string;role:Role;active:boolean;joined_at:string}
type Invite={id:string;invited_email:string;role:string;created_at:string;expires_at:string;accepted_at:string|null;revoked_at:string|null}
type Dashboard={name:string;role:Role;months:number;generated_at:string;summary:Summary;monthly:Month[];pets:Pet[];requests:Request[];members:Member[];invites:Invite[]}
type Tab='overview'|'pets'|'adoptions'|'team'|'report'
const statuses:Record<string,string>={available:'Disponível',reserved:'Reservado',adopted:'Adotado (declarado)',pending:'Recebida',in_review:'Em análise',approved:'Aprovada',rejected:'Recusada',cancelled:'Cancelada',completed:'Concluída'}
const n=(v:number|null|undefined)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('pt-BR'):'—'
const date=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString('pt-BR'):'—'
const monthName=(v:string)=>{const [year,month]=v.split('-').map(Number);return new Date(year,month-1,1).toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}).replace('.','')}
const csvCell=(v:unknown)=>{let value=String(v??'');if(/^[\s]*[=+@-]/.test(value))value="'"+value;return '"'+value.replace(/"/g,'""')+'"'}
const saveCsv=(name:string,rows:unknown[][])=>{
 const csv='\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')
 const file=new Blob([csv],{type:'text/csv;charset=utf-8'})
 const url=URL.createObjectURL(file)
 const a=document.createElement('a');a.href=url;a.download=name;a.click()
 window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export default function OrgManagement({user,onLogin}:{user:User|null;onLogin:()=>void}){
 const [organizations,setOrganizations]=useState<Org[]>([])
 const [selected,setSelected]=useState('')
 const [data,setData]=useState<Dashboard|null>(null)
 const [tab,setTab]=useState<Tab>('overview')
 const [months,setMonths]=useState<6|12>(6)
 const [creating,setCreating]=useState(false)
 const [orgName,setOrgName]=useState('')
 const [inviteEmail,setInviteEmail]=useState('')
 const [inviteRole,setInviteRole]=useState<'editor'|'viewer'>('editor')
 const [inviteLink,setInviteLink]=useState('')
 const [ownPets,setOwnPets]=useState<{id:string;name:string}[]>([])
 const [stages,setStages]=useState<Record<string,string>>({})
 const [notes,setNotes]=useState<Record<string,string>>({})
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [refresh,setRefresh]=useState(0)
 const [inviteToken,setInviteToken]=useState(()=>{
   const token=new URLSearchParams(window.location.search).get('convite')
   if(token&&/^[0-9a-f-]{36}$/i.test(token)){sessionStorage.setItem('caonect_org_invite',token);return token}
   return sessionStorage.getItem('caonect_org_invite')||''
 })
 const reload=()=>setRefresh(v=>v+1)
 const readOrgs=useCallback(async()=>{
  if(!supabase||!user)return
  const {data:result,error:e}=await supabase.rpc('caonect_org_access')
  if(e)throw e
  const list=Array.isArray(result)?result as Org[]:[]
  setOrganizations(list)
  setSelected(previous=>list.some(o=>o.id===previous)?previous:(list[0]?.id||''))
 },[user?.id])
 useEffect(()=>{
  if(!user){setOrganizations([]);setSelected('');setData(null);return}
  let active=true
  const load=async()=>{
   try{await readOrgs()}
   catch(e){if(active)setError('Não foi possível carregar a Gestão. A migração DIFF 008–011 pode estar pendente no Supabase. '+(e instanceof Error?e.message:''))}
  }
  void load()
  return()=>{active=false}
 },[readOrgs,refresh])
 useEffect(()=>{
  if(!supabase||!user||!selected){setData(null);return}
  const client=supabase
  let active=true
  setLoading(true)
  client.rpc('caonect_org_dashboard',{p_organization_id:selected,p_months:months})
   .then(({data:result,error:e})=>{
    if(!active)return
    if(e){setError(e.message);setData(null)}
    else{setData(result as Dashboard);setError('')}
   }).then(()=>{if(active)setLoading(false)},e=>{if(active){setError(String(e));setLoading(false)}})
  return()=>{active=false}
 },[user?.id,selected,months,refresh])
 useEffect(()=>{
  if(!supabase||!user||!selected||!data||data.role==='viewer')return
  let active=true
  supabase.from('pets').select('id,name').eq('owner_id',user.id).is('organization_id',null)
   .then(({data:result})=>{if(active)setOwnPets((result||[]) as {id:string;name:string}[])})
  return()=>{active=false}
 },[user?.id,selected,data?.role,refresh])
 const invoke=async(name:string,args:Record<string,unknown>,message:string)=>{
  if(!supabase)return
  setBusy(true);setError('');setNotice('')
  try{
   const {error:e}=await supabase.rpc(name,args)
   if(e)throw e
   setNotice(message);reload()
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir a operação.')}
  finally{setBusy(false)}
 }
 const create=async()=>{
  if(!supabase||!orgName.trim())return
  setBusy(true);setError('')
  try{
   const {data:id,error:e}=await supabase.rpc('caonect_org_create',{p_name:orgName.trim()})
   if(e)throw e
   setCreating(false);setOrgName('');setSelected(id as string);setNotice('Instituição criada. Seus animais já cadastrados foram vinculados.');reload()
  }catch(e){setError(e instanceof Error?e.message:'Falha ao criar instituição.')}
  finally{setBusy(false)}
 }
 const accept=async()=>{
  if(!supabase||!inviteToken)return
  setBusy(true);setError('')
  try{
   const {data:id,error:e}=await supabase.rpc('caonect_org_accept_invite',{p_token:inviteToken})
   if(e)throw e
   setSelected(id as string);setInviteToken('');sessionStorage.removeItem('caonect_org_invite')
   const url=new URL(window.location.href);url.searchParams.delete('convite');url.searchParams.set('pagina','gestao');window.history.replaceState({},'',url.pathname+url.search)
   setNotice('Convite aceito. Sua equipe já pode utilizar o Cãonect Gestão.');reload()
  }catch(e){setError(e instanceof Error?e.message:'Falha ao aceitar convite.')}
  finally{setBusy(false)}
 }
 const invite=async()=>{
  if(!supabase||!selected||!inviteEmail.trim())return
  setBusy(true);setError('');setInviteLink('')
  try{
   const {data:token,error:e}=await supabase.rpc('caonect_org_invite',{p_organization_id:selected,p_email:inviteEmail.trim(),p_role:inviteRole})
   if(e)throw e
   const link=new URL(window.location.origin+window.location.pathname)
   link.searchParams.set('convite',token as string)
   setInviteLink(link.toString());setInviteEmail('');setNotice('Convite criado. Compartilhe o link somente com o e-mail indicado.');reload()
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível gerar o convite.')}
  finally{setBusy(false)}
 }
 const copyInvite=async()=>{try{await navigator.clipboard.writeText(inviteLink);setNotice('Link copiado.')}catch{setNotice('Copie o link no campo abaixo.')}}
 const saveStage=(r:Request)=>{
   const stage=stages[r.id]||r.stage||''
   const note=notes[r.id]??r.internal_note??''
   if(!stage)return
   void invoke('caonect_org_set_case_stage',{p_organization_id:selected,p_request_id:r.id,p_stage:stage,p_note:note},'Etapa de acompanhamento registrada.')
 }
 const role=data?.role
 const manager=role==='manager'
 const editor=manager||role==='editor'
 const s=data?.summary
 const completed=(data?.monthly||[]).reduce((a,b)=>a+b.completed,0)
 const maxChart=useMemo(()=>Math.max(1,...(data?.monthly||[]).map(m=>Math.max(m.completed,m.requests,m.registered))),[data?.monthly])
 const reportRows=()=>[['Mês','Animais cadastrados','Pedidos de adoção','Adoções concluídas'],...(data?.monthly||[]).map(m=>[m.month,m.registered,m.requests,m.completed])]
 return <section className="section page org-management">
  <div className="org-heading">
   <div><span className="kicker"><Building2 size={17}/> CÃONECT GESTÃO</span><h1>Gestão da minha ONG</h1><p>Animais, adoções e impacto social em um só lugar. Cada ONG visualiza somente seus próprios dados.</p></div>
   <div className="org-heading-icon"><PawPrint size={35}/></div>
  </div>
  {!user?<div className="org-empty"><LockKeyhole size={32}/><h2>Acesso para ONGs e suas equipes</h2><p>Entre na sua conta com o e-mail usado na instituição ou no convite.</p><button className="primary" onClick={onLogin}>Entrar / Criar conta</button></div>:<>
   {inviteToken&&<div className="org-invite-banner"><Mail size={23}/><div><strong>Você recebeu um convite para uma equipe.</strong><p>Para aceitar, sua conta precisa ter o mesmo e-mail confirmado do convite.</p></div><button className="primary" disabled={busy} onClick={accept}>Aceitar convite</button></div>}
   {error&&<p className="org-error" role="alert">{error}</p>}
   {notice&&<p className="org-notice" role="status"><CheckCircle2 size={17}/>{notice}</p>}
   <div className="org-select-row">
    {organizations.length>0&&<label>Instituição <select value={selected} onChange={e=>{setSelected(e.target.value);setTab('overview');setInviteLink('')}}>{organizations.map(o=><option value={o.id} key={o.id}>{o.name}</option>)}</select></label>}
    {user.user_metadata?.role==='ngo'&&organizations.every(o=>o.role!=='manager')&&<button className="secondary" onClick={()=>setCreating(!creating)}><Building2 size={16}/> Cadastrar minha ONG</button>}
   </div>
   {creating&&<div className="org-form"><label>Nome da instituição<input maxLength={120} value={orgName} onChange={e=>setOrgName(e.target.value)} placeholder="Nome da ONG" /></label><button className="primary" disabled={busy||orgName.trim().length<2} onClick={create}>Criar instituição</button></div>}
   {organizations.length===0&&!creating&&<div className="org-empty"><Building2 size={35}/><h2>Seu espaço gerencial começa aqui</h2><p>Se você representa uma ONG, cadastre sua instituição. Se faz parte da equipe, peça ao gestor um link de convite.</p>{user.user_metadata?.role==='ngo'&&<button className="primary" onClick={()=>setCreating(true)}>Criar minha ONG</button>}</div>}
   {selected&&loading&&<div className="org-loading"><RefreshCw size={20}/> Atualizando indicadores…</div>}
   {selected&&data&&<>
    <div className="org-toolbar">
      <div><h2>{data.name}</h2><small>Seu acesso: {manager?'Gestor':role==='editor'?'Voluntário': 'Consulta gerencial'}</small></div>
      <div className="org-period"><label>Período<select value={months} onChange={e=>setMonths(Number(e.target.value) as 6|12)}><option value={6}>6 meses</option><option value={12}>12 meses</option></select></label><button className="secondary" onClick={reload}><RefreshCw size={16}/> Atualizar</button></div>
    </div>
    <nav className="org-tabs" aria-label="Seções de gestão">{([{id:'overview',title:'Indicadores'},{id:'pets',title:'Animais'},{id:'adoptions',title:'Adoções'},{id:'team',title:'Equipe'},{id:'report',title:'Impacto social'}] as const).filter(t=>(editor||!['pets','adoptions','team'].includes(t.id))&&(t.id!=='team'||manager)).map(t=><button key={t.id} type="button" className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}>{t.title}</button>)}</nav>
    {(tab==='overview'||tab==='report')&&<>
      <div className="org-kpis">
       {([{title:'Animais cadastrados',value:s?.total,icon:<PawPrint/>},{title:'Disponíveis para adoção',value:s?.available,icon:<HeartHandshake/>},{title:'Solicitações pendentes',value:s?.pending_requests,icon:<ClipboardList/>},{title:'Adoções concluídas',value:s?.completed,icon:<CheckCircle2/>}] as const).map(k=><article key={k.title}>{k.icon}<span>{k.title}</span><strong>{n(k.value)}</strong></article>)}
      </div>
      <div className="org-metrics">
       <div><h3>Pedidos recebidos</h3><strong>{n(s?.requests)}</strong></div>
       <div><h3>Reservados</h3><strong>{n(s?.reserved)}</strong></div>
       <div><h3>Marcados como adotados</h3><strong>{n(s?.adopted_declared)}</strong></div>
       <div><h3>Tempo médio até a conclusão</h3><strong>{s?.avg_days==null?'—':n(s.avg_days)+' dias'}</strong></div>
      </div>
      <div className="org-chart-panel">
       <h3>Movimentação mensal da ONG</h3><p>Animais cadastrados, solicitações e adoções concluídas, sem acumular meses.</p>
       <div className="org-chart" aria-label="Gráfico mensal">
        {(data.monthly||[]).map(m=><div key={m.month} className="org-chart-month">
         <div className="org-chart-track">
          <div className="org-chart-column" title={'Animais: '+m.registered} style={{height:Math.max(3,m.registered/maxChart*100)+'%',background:'#8dae9a'}}/>
          <div className="org-chart-column" title={'Solicitações: '+m.requests} style={{height:Math.max(3,m.requests/maxChart*100)+'%',background:'#c99070'}}/>
          <div className="org-chart-column" title={'Concluídas: '+m.completed} style={{height:Math.max(3,m.completed/maxChart*100)+'%',background:'#285b4e'}}/>
         </div><small>{monthName(m.month)}</small></div>)}
       </div>
       <div className="org-legend"><span><i style={{background:'#8dae9a'}}/> Animais</span><span><i style={{background:'#c99070'}}/> Pedidos</span><span><i style={{background:'#285b4e'}}/> Concluídas</span></div>
      </div>
    </>}
    {tab==='pets'&&editor&&<div className="org-panel"><h3>Animais vinculados à instituição</h3><p>Até 200 registros recentes. Atualizações de status são registradas na instituição.</p>
     {ownPets.length>0&&<div className="org-attach"><strong>Seus animais ainda sem vínculo institucional</strong>{ownPets.map(p=><div key={p.id}><span>{p.name}</span><button className="secondary" disabled={busy} onClick={()=>void invoke('caonect_org_attach_own_pet',{p_organization_id:selected,p_pet_id:p.id},'Animal vinculado à ONG.')}>Vincular à ONG</button></div>)}</div>}
     <div className="org-table-wrap"><table><thead><tr><th>Animal</th><th>Localização</th><th>Status</th><th>Pedidos</th><th>Ação</th></tr></thead><tbody>
      {data.pets.map(p=><tr key={p.id}><td><strong>{p.name}</strong><small>{p.species} · {date(p.created_at)}</small></td><td>{p.district}, {p.city}</td><td>{statuses[p.status]||p.status}</td><td>{n(p.requests)}</td><td>{p.status==='adopted'?'Concluído':<div className="org-actions">{(['available','reserved'] as const).filter(st=>p.status!==st).map(st=><button key={st} className="secondary" disabled={busy} onClick={()=>void invoke('caonect_org_set_pet_status',{p_organization_id:selected,p_pet_id:p.id,p_status:st},'Status do animal atualizado.')}>{st==='reserved'?'Reservar':'Disponibilizar'}</button>)}</div>}</td></tr>)}
     </tbody></table>{data.pets.length===0&&<p>Nenhum animal vinculado. Cadastre-o em Perfil e vincule-o à ONG.</p>}</div>
    </div>}
    {tab==='adoptions'&&editor&&<div className="org-panel"><h3>Funil de adoções</h3><p>Os pedidos são filtrados por animais da sua ONG. Aprovações exigem questionário; conclusão exige aprovação prévia.</p>
     <div className="org-table-wrap"><table><thead><tr><th>Animal / interessado</th><th>Data</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
     {data.requests.map(r=><tr key={r.id}><td><strong>{r.pet_name}</strong><small>{r.applicant_name||'Interessado'} · {r.has_questionnaire?'Questionário recebido':'Questionário pendente'}</small></td><td>{date(r.created_at)}</td><td>{statuses[r.status]||r.status}</td><td><div className="org-actions">
       {r.status==='pending'&&<button disabled={busy} className="secondary" onClick={()=>void invoke('caonect_org_set_request_status',{p_organization_id:selected,p_request_id:r.id,p_status:'in_review'},'Solicitação em análise.')}>Analisar</button>}
       {['pending','in_review'].includes(r.status)&&<button disabled={busy||!r.has_questionnaire} title={!r.has_questionnaire?'Questionário obrigatório':'Aprovar'} className="secondary" onClick={()=>void invoke('caonect_org_set_request_status',{p_organization_id:selected,p_request_id:r.id,p_status:'approved'},'Solicitação aprovada.')}>Aprovar</button>}
       {r.status==='approved'&&<button disabled={busy} className="primary" onClick={()=>void invoke('caonect_org_complete_adoption',{p_organization_id:selected,p_request_id:r.id},'Adoção concluída e animal atualizado.')}>Concluir adoção</button>}
       {['pending','in_review','approved'].includes(r.status)&&<button disabled={busy} className="secondary" onClick={()=>void invoke('caonect_org_set_request_status',{p_organization_id:selected,p_request_id:r.id,p_status:'rejected'},'Solicitação recusada.')}>Recusar</button>}
       {['completed','rejected','cancelled'].includes(r.status)&&<small>{r.status==='completed'?'Adoção concluída':'Encerrada'}</small>}
       </div>
       {!['rejected','cancelled'].includes(r.status)&&<div className="org-stage"><label>Etapa interna<select value={stages[r.id]??r.stage??''} onChange={e=>setStages(prev=>({...prev,[r.id]:e.target.value}))}><option value="">Sem etapa extra</option>
        {(r.status==='completed'?([['followup_7d','Pós-adoção: 7 dias'],['followup_30d','Pós-adoção: 30 dias'],['followup_90d','Pós-adoção: 90 dias'],['followup_done','Acompanhamento concluído']]):([['screening','Triagem'],['interview','Entrevista'],['visit','Visita'],['waiting','Aguardando retorno']])).map(([v,label])=><option key={v} value={v}>{label}</option>)}
       </select></label><label>Registro interno<textarea maxLength={1500} rows={2} value={notes[r.id]??r.internal_note??''} onChange={e=>setNotes(prev=>({...prev,[r.id]:e.target.value}))} placeholder="Observação para sua equipe (opcional)"/></label><button className="secondary" disabled={busy||!(stages[r.id]??r.stage)} onClick={()=>saveStage(r)}>Salvar etapa</button></div>}
       </td></tr>)}
     </tbody></table>{data.requests.length===0&&<p>Nenhuma solicitação de adoção recebida.</p>}</div>
     <p className="org-help"><MessageCircle size={16}/> As mensagens pessoais continuam disponíveis apenas aos participantes das conversas. O painel não expõe o conteúdo privado do chat.</p>
    </div>}
    {tab==='team'&&manager&&<div className="org-panel"><h3>Equipe e convites</h3><p>Convites expiram em 7 dias e só podem ser aceitos por uma conta com e-mail confirmado correspondente.</p>
     <div className="org-team-invite"><label>E-mail do voluntário<input inputMode="email" type="email" value={inviteEmail} placeholder="voluntario@exemplo.com" onChange={e=>setInviteEmail(e.target.value)}/></label><label>Permissão<select value={inviteRole} onChange={e=>setInviteRole(e.target.value as 'editor'|'viewer')}><option value="editor">Voluntário (gerenciar animais e adoções)</option><option value="viewer">Consulta gerencial (somente indicadores)</option></select></label><button className="primary" disabled={busy||!inviteEmail.includes('@')} onClick={invite}><UserPlus size={16}/> Gerar convite</button></div>
     {inviteLink&&<div className="org-copy"><label>Link pessoal para compartilhar<input readOnly value={inviteLink} onFocus={e=>e.target.select()}/></label><button className="secondary" onClick={()=>void copyInvite()}><Link2 size={16}/> Copiar link</button><small>O Cãonect gera o link; o envio por e-mail é feito pelo gestor.</small></div>}
     <h4>Membros da ONG</h4><div className="org-table-wrap"><table><thead><tr><th>Membro</th><th>Permissão</th><th>Participação</th><th>Ação</th></tr></thead><tbody>{data.members.map(m=><tr key={m.user_id}><td>{m.display_name||'Sem nome'}</td><td>{m.role==='manager'?'Gestor':m.role==='editor'?'Voluntário':'Consulta'}</td><td>{m.active?'Ativo':'Desativado'}</td><td>{m.role==='manager'?'Gestor protegido':<div className="org-actions"><button disabled={busy} className="secondary" onClick={()=>void invoke('caonect_org_set_member_role',{p_organization_id:selected,p_user_id:m.user_id,p_role:m.role==='editor'?'viewer':'editor',p_active:true},'Permissão atualizada.')}>{m.role==='editor'?'Mudar para consulta':'Mudar para voluntário'}</button><button className="secondary" disabled={busy} onClick={()=>void invoke('caonect_org_set_member_role',{p_organization_id:selected,p_user_id:m.user_id,p_role:m.role,p_active:!m.active},'Acesso atualizado.')}>{m.active?'Desativar':'Reativar'}</button></div>}</td></tr>)}</tbody></table></div>
     <h4>Convites recentes</h4><div className="org-table-wrap"><table><thead><tr><th>E-mail</th><th>Perfil</th><th>Situação</th><th>Ação</th></tr></thead><tbody>{data.invites.map(i=><tr key={i.id}><td>{i.invited_email}</td><td>{i.role==='editor'?'Voluntário':'Consulta'}</td><td>{i.accepted_at?'Aceito':i.revoked_at?'Revogado':new Date(i.expires_at)<new Date()?'Expirado':'Pendente'}</td><td>{!i.accepted_at&&!i.revoked_at?<button className="secondary" disabled={busy} onClick={()=>void invoke('caonect_org_revoke_invite',{p_organization_id:selected,p_invite_id:i.id},'Convite revogado.')}>Revogar</button>:'—'}</td></tr>)}</tbody></table></div>
    </div>}
    {tab==='report'&&<div className="org-panel org-impact"><span className="kicker"><FileText size={16}/> PRESTAÇÃO DE CONTAS</span><h2>Relatório de impacto social</h2><p><strong>{data.name}</strong> · Período: últimos {months} meses · Gerado em {date(data.generated_at)}</p>
     <div className="org-impact-stats"><div><span>Animais cadastrados (total)</span><strong>{n(s?.total)}</strong></div><div><span>Adoções concluídas no período</span><strong>{n(completed)}</strong></div><div><span>Solicitações no período</span><strong>{n(data.monthly.reduce((acc,m)=>acc+m.requests,0))}</strong></div><div><span>Animais disponíveis atualmente</span><strong>{n(s?.available)}</strong></div></div>
     <h3>Resultados mensais</h3><div className="org-table-wrap"><table><thead><tr><th>Mês</th><th>Cadastros</th><th>Pedidos</th><th>Adoções concluídas</th></tr></thead><tbody>{data.monthly.map(m=><tr key={m.month}><td>{monthName(m.month)}</td><td>{n(m.registered)}</td><td>{n(m.requests)}</td><td>{n(m.completed)}</td></tr>)}</tbody></table></div>
     <p className="org-disclaimer">As conclusões correspondem a solicitações efetivamente finalizadas no Cãonect. A marcação manual de um animal como adotado é informada separadamente. Não representa auditoria externa ou verificação presencial.</p>
     <div className="org-export"><button className="secondary" onClick={()=>saveCsv('caonect-ong-relatorio-'+months+'-meses.csv',reportRows())}><Download size={17}/> Baixar CSV</button><button className="primary" onClick={()=>window.print()}><FileText size={17}/> Imprimir / Salvar PDF</button></div>
    </div>}
    <p className="org-footer-note"><ShieldCheck size={15}/> Indicadores consolidados da instituição. Dados pessoais e conversas privadas não são exportados.</p>
   </>}
  </>}
 </section>
}
