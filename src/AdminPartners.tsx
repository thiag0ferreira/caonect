import {useEffect,useState,type FormEvent} from 'react'
import {ArrowLeft,Building2,CheckCircle2,ClipboardCheck,ExternalLink,Plus,RefreshCw,ShieldCheck,Store,XCircle} from 'lucide-react'
import {supabase} from './supabase'
import {PARTNER_CATEGORIES,categoryName,type Partner,type PartnerApplication,type PartnerCategory} from './partnerModel'
import {SUPPORTED_CITIES} from './supportedLocations'
import './partners.css'

type StoreData={
 name:string;category:PartnerCategory;city:string;district:string;address:string;description:string;
 whatsapp:string;website:string;instagram:string;image_url:string;is_active:boolean
}
const blank:StoreData={name:'',category:'pet_shop',city:'Brasília',district:'',address:'',
 description:'',whatsapp:'',website:'',instagram:'',image_url:'',is_active:true}
const asStore=(p:Partner):StoreData=>({
 name:p.name,category:p.category,city:p.city,district:p.district,address:p.address,
 description:p.description,whatsapp:p.whatsapp,website:p.website,instagram:p.instagram,
 image_url:p.image_url,is_active:Boolean(p.is_active)
})
const date=(raw:string)=>new Date(raw).toLocaleDateString('pt-BR')
export default function AdminPartners(){
 const [requests,setRequests]=useState<PartnerApplication[]>([])
 const [partners,setPartners]=useState<Partner[]>([])
 const [tab,setTab]=useState<'requests'|'partners'>('requests')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [refresh,setRefresh]=useState(0)
 const [review,setReview]=useState<{item:PartnerApplication;approve:boolean}|null>(null)
 const [reviewNote,setReviewNote]=useState('')
 const [vetChecked,setVetChecked]=useState(false)
 const [editId,setEditId]=useState<string|null>(null)
 const [editing,setEditing]=useState(false)
 const [form,setForm]=useState<StoreData>(blank)
 const update=<K extends keyof StoreData>(key:K,value:StoreData[K])=>setForm(p=>({...p,[key]:value}))
 useEffect(()=>{
  if(!supabase)return
  let live=true
  supabase.rpc('caonect_partners_admin').then(({data,error})=>{
   if(!live)return
   if(error)setError('Falha ao carregar gestão de parceiros: '+error.message)
   else{
    setRequests((data?.requests||[]) as PartnerApplication[])
    setPartners((data?.partners||[]) as Partner[])
   }
   setLoading(false)
  })
  return()=>{live=false}
 },[refresh])
 const reload=()=>{setLoading(true);setRefresh(v=>v+1)}
 const openReview=(item:PartnerApplication,approve:boolean)=>{
  setReview({item,approve});setReviewNote('');setVetChecked(false);setError('');setNotice('')
 }
 const submitReview=async(e:FormEvent)=>{
  e.preventDefault()
  if(!supabase||!review||busy||reviewNote.trim().length<10||(review.approve&&review.item.category==='veterinaria'&&!vetChecked))return
  setBusy(true);setError('')
  const {error:err}=await supabase.rpc('caonect_partner_review',{
   p_request_id:review.item.id,p_approve:review.approve,p_note:reviewNote.trim()
  })
  setBusy(false)
  if(err){setError(err.message);return}
  setReview(null)
  setNotice(review.approve?'Parceiro cadastrado e publicado.':'Solicitação recusada. Decisão registrada.')
  reload()
 }
 const editPartner=(p?:Partner)=>{
  setEditId(p?.id||null);setForm(p?asStore(p):{...blank});setEditing(true);setReview(null);setError('');setNotice('')
  window.setTimeout(()=>document.getElementById('ca-admin-partner-editor')?.scrollIntoView({behavior:'smooth',block:'start'}),100)
 }
 const save=async(e:FormEvent)=>{
  e.preventDefault()
  if(!supabase||busy)return
  setBusy(true);setError('')
  const {error:err}=await supabase.rpc('caonect_partner_save',{p_id:editId,p_data:form})
  setBusy(false)
  if(err){setError('Não foi possível salvar: '+err.message);return}
  setNotice(editId?'Informações comerciais atualizadas.':'Parceiro cadastrado por você e publicado.')
  setEditing(false);setEditId(null);setTab('partners');reload()
 }
 return <div className="ca-admin-partners">
  <div className="ca-admin-partner-heading">
   <div><span className="kicker"><Store size={16}/> NOVA FRENTE DO CÃONECT</span><h2>Gestão de parceiros</h2><p>Apenas a administração publica estabelecimentos. Solicitações recebidas não aparecem no catálogo até serem aprovadas.</p></div>
   <div className="ca-admin-partner-actions"><button type="button" className="secondary" onClick={reload}><RefreshCw size={16}/> Atualizar</button><button type="button" className="primary" onClick={()=>editPartner()}><Plus size={16}/> Cadastrar parceiro</button></div>
  </div>
  <div className="ca-admin-partner-kpis">
   <article><strong>{requests.filter(r=>r.status==='pending').length}</strong><span>Aguardando análise</span></article>
   <article><strong>{partners.filter(p=>p.is_active).length}</strong><span>Parceiros publicados</span></article>
   <article><strong>{partners.filter(p=>!p.is_active).length}</strong><span>Perfis desativados</span></article>
   <article><strong>{requests.filter(r=>r.status==='approved').length}</strong><span>Solicitações aprovadas</span></article>
  </div>
  <div className="ca-admin-partner-tabs"><button className={tab==='requests'?'active':''} onClick={()=>{setTab('requests');setEditing(false)}}>Solicitações ({requests.filter(r=>r.status==='pending').length} novas)</button><button className={tab==='partners'?'active':''} onClick={()=>{setTab('partners');setEditing(false)}}>Parceiros cadastrados ({partners.length})</button></div>
  {error&&<p className="ca-partner-error" role="alert">{error}</p>}
  {notice&&<p className="ca-partner-success-note" role="status"><CheckCircle2 size={16}/>{notice}</p>}
  {editing?<form className="ca-admin-partner-editor ca-partner-form" id="ca-admin-partner-editor" onSubmit={save}>
    <div className="ca-admin-partner-edithead"><h3>{editId?'Editar perfil comercial':'Novo parceiro comercial'}</h3><button className="secondary" type="button" onClick={()=>setEditing(false)}><ArrowLeft size={16}/> Voltar</button></div>
    <div className="ca-partner-form-row"><label>Nome do estabelecimento *<input required minLength={3} maxLength={120} value={form.name} onChange={e=>update('name',e.target.value)}/></label><label>Categoria *<select value={form.category} onChange={e=>update('category',e.target.value as PartnerCategory)}>{PARTNER_CATEGORIES.map(c=><option value={c.id} key={c.id}>{c.label}</option>)}</select></label></div>
    <div className="ca-partner-form-row"><label>Cidade *<select value={form.city} onChange={e=>update('city',e.target.value)}>{SUPPORTED_CITIES.map(c=><option key={c.city} value={c.city}>{c.label}</option>)}</select></label><label>Região / bairro *<input required minLength={2} maxLength={100} value={form.district} onChange={e=>update('district',e.target.value)} placeholder="Ex.: Taguatinga Norte"/></label></div>
    <label>Endereço comercial<input maxLength={180} value={form.address} onChange={e=>update('address',e.target.value)}/></label>
    <label>Descrição pública *<textarea required minLength={15} maxLength={1500} rows={4} value={form.description} onChange={e=>update('description',e.target.value)}/></label>
    <div className="ca-partner-form-row"><label>WhatsApp comercial<input type="tel" maxLength={24} value={form.whatsapp} onChange={e=>update('whatsapp',e.target.value)}/></label><label>Instagram<input maxLength={150} value={form.instagram} onChange={e=>update('instagram',e.target.value)}/></label></div>
    <div className="ca-partner-form-row"><label>Website<input type="url" maxLength={350} value={form.website} onChange={e=>update('website',e.target.value)}/></label><label>URL pública da imagem (HTTPS)<input type="url" maxLength={800} value={form.image_url} onChange={e=>update('image_url',e.target.value)} placeholder="https://..."/></label></div>
    <label className="ca-partner-consent"><input type="checkbox" checked={form.is_active} onChange={e=>update('is_active',e.target.checked)}/> <span>Perfil ativo e visível publicamente no catálogo de parceiros</span></label>
    {form.category==='veterinaria'&&<p className="ca-admin-vet-note"><ShieldCheck size={16}/> Verifique a regularidade profissional, as informações de atendimento e a publicidade permitida antes de publicar.</p>}
    <button type="submit" className="primary" disabled={busy}>{busy?'Salvando…':'Salvar parceiro'} <CheckCircle2 size={16}/></button>
   </form>:
   loading?<p className="ca-admin-partner-loading">Carregando dados comerciais…</p>:
   tab==='requests'?<div className="ca-admin-partner-list">{requests.length===0?<div className="ca-partner-empty"><ClipboardCheck size={30}/><h3>Nenhuma solicitação ainda.</h3><p>Quando um estabelecimento preencher o formulário, ele aparecerá aqui para análise.</p></div>:requests.map(r=><article className="ca-admin-partner-request" key={r.id}>
      <div className="ca-admin-partner-request-top"><div><strong>{r.business_name}</strong><p>{categoryName(r.category)} · {r.district}, {r.city}</p></div><span className={'ca-admin-partner-status '+r.status}>{r.status==='pending'?'Pendente':r.status==='approved'?'Aprovada':'Recusada'}</span></div>
      <p className="ca-admin-partner-description">{r.description}</p>
      <div className="ca-admin-partner-request-info">
       <span><b>Responsável:</b> {r.contact_name}</span><span><b>E-mail:</b> {r.contact_email}</span>
       <span><b>WhatsApp:</b> {r.contact_whatsapp}</span><span><b>CNPJ informado:</b> {r.business_cnpj||'Não informado'}</span>
       <span><b>Endereço:</b> {r.address||'Não informado'}</span><span><b>Recebido em:</b> {date(r.created_at)}</span>
      </div>
      {r.status==='pending'?<div className="ca-admin-partner-request-actions"><button className="primary" type="button" onClick={()=>openReview(r,true)}><CheckCircle2 size={16}/> Aprovar e publicar</button><button className="secondary" type="button" onClick={()=>openReview(r,false)}><XCircle size={16}/> Recusar</button></div>:
       <p className="ca-admin-review-note"><b>Decisão registrada:</b> {r.admin_note||'Sem observação'}</p>}
     </article>)}</div>:
   <div className="ca-admin-partner-list">{partners.length===0?<div className="ca-partner-empty"><Building2 size={32}/><h3>Nenhum parceiro cadastrado.</h3><p>Você pode criar um diretamente ou aprovar uma solicitação.</p><button type="button" className="primary" onClick={()=>editPartner()}>Cadastrar primeiro parceiro</button></div>:
    partners.map(p=><article className="ca-admin-partner-request" key={p.id}>
     <div className="ca-admin-partner-request-top"><div><strong>{p.name}</strong><p>{categoryName(p.category)} · {p.district}, {p.city}</p></div><span className={'ca-admin-partner-status '+(p.is_active?'approved':'rejected')}>{p.is_active?'Publicado':'Desativado'}</span></div>
     <p className="ca-admin-partner-description">{p.description}</p><div className="ca-admin-partner-request-actions"><button className="secondary" type="button" onClick={()=>editPartner(p)}>Editar e ajustar publicação <ExternalLink size={16}/></button></div>
    </article>)}</div>}
  {review&&<div className="ca-admin-partner-overlay" onClick={()=>!busy&&setReview(null)}><div role="dialog" aria-modal="true" aria-label="Analisar solicitação de parceria" className="ca-admin-partner-dialog" onClick={e=>e.stopPropagation()}>
    <h3>{review.approve?'Aprovar e publicar parceiro':'Recusar solicitação'}</h3>
    <p><strong>{review.item.business_name}</strong> · {categoryName(review.item.category)}</p>
    <p>{review.approve?'Confirme que verificou os dados comerciais antes de tornar o perfil público.':'Registre um motivo objetivo. O solicitante não receberá mensagem automática neste DIFF.'}</p>
    <form onSubmit={submitReview}><label>Justificativa administrativa (10–1500 caracteres) *<textarea rows={4} minLength={10} maxLength={1500} required value={reviewNote} onChange={e=>setReviewNote(e.target.value)} placeholder="Ex.: Conferi os contatos comerciais e a identificação informada."/></label>
    {review.approve&&review.item.category==='veterinaria'&&<label className="ca-partner-consent"><input type="checkbox" required checked={vetChecked} onChange={e=>setVetChecked(e.target.checked)}/><span>Conferi os registros e as informações profissionais pertinentes, além dos limites de publicidade do setor veterinário.</span></label>}
    <div className="ca-admin-partner-request-actions"><button className="secondary" type="button" disabled={busy} onClick={()=>setReview(null)}>Cancelar</button><button className="primary" type="submit" disabled={busy||reviewNote.trim().length<10||(review.approve&&review.item.category==='veterinaria'&&!vetChecked)}>{busy?'Salvando…':review.approve?'Confirmar publicação':'Confirmar recusa'}</button></div></form>
   </div></div>}
 </div>
}
