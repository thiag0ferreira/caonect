import {useEffect,useMemo,useState,type FormEvent} from 'react'
import {ArrowRight,Building2,CheckCircle2,ClipboardCheck,ExternalLink,HeartHandshake,Instagram,Mail,MapPin,MessageCircle,Search,Send,ShieldCheck,Sparkles,Store,TicketPercent} from 'lucide-react'
import {supabase} from './supabase'
import {PARTNER_CATEGORIES,categoryName,emptyApplication,instagramLink,websiteLink,type Partner,type PartnerForm,type PartnerCategory} from './partnerModel'
import {SUPPORTED_CITIES,FERNANDOPOLIS_AREAS} from './supportedLocations'
import {RAS} from './dfRegions'
import './partners.css'

export default function Partners(){
 const [list,setList]=useState<Partner[]>([])
 const [loading,setLoading]=useState(true)
 const [loadError,setLoadError]=useState('')
 const [city,setCity]=useState('Todas')
 const [category,setCategory]=useState('Todas')
 const [query,setQuery]=useState('')
 const [region,setRegion]=useState('')
 const [showForm,setShowForm]=useState(()=>new URLSearchParams(window.location.search).has('solicitar'))
 const [form,setForm]=useState<PartnerForm>(emptyApplication)
 const [sending,setSending]=useState(false)
 const [sent,setSent]=useState(false)
 const [formError,setFormError]=useState('')

 useEffect(()=>{
  if(!supabase){setLoadError('O catálogo está temporariamente indisponível.');setLoading(false);return}
  let active=true
  supabase.rpc('caonect_partners_public',{p_city:null,p_category:null}).then(({data,error})=>{
   if(!active)return
   if(error)setLoadError('Não conseguimos carregar os parceiros agora. Tente atualizar a página.')
   else setList((Array.isArray(data)?data:[]) as Partner[])
   setLoading(false)
  })
  return()=>{active=false}
 },[])
 const filtered=useMemo(()=>{
  const term=query.trim().toLocaleLowerCase('pt-BR')
  const district=region.trim().toLocaleLowerCase('pt-BR')
  return list.filter(p=>(city==='Todas'||p.city===city)
   &&(category==='Todas'||p.category===category)
   &&(!district||p.district.toLocaleLowerCase('pt-BR').includes(district))
   &&(!term||[p.name,p.category,categoryName(p.category),p.description,p.district,p.city].some(v=>v.toLocaleLowerCase('pt-BR').includes(term))))
 },[list,city,category,query,region])
 const change=<K extends keyof PartnerForm>(key:K,value:PartnerForm[K])=>setForm(p=>({...p,[key]:value}))
 const apply=async(event:FormEvent)=>{
  event.preventDefault()
  if(!supabase||sending||sent)return
  setFormError('')
  if(!form.agreed_to_processing){
   setFormError('É necessário autorizar o uso dos dados de contato para analisar a solicitação.')
   return
  }
  setSending(true)
  try{
   const {error}=await supabase.rpc('caonect_partner_request',{p_form:form})
   if(error)throw error
   setSent(true)
  }catch(e){
   setFormError(e instanceof Error?e.message:'Não conseguimos registrar sua solicitação.')
  }finally{setSending(false)}
 }
 const startRequest=()=>{
  setShowForm(true)
  window.setTimeout(()=>document.getElementById('ca-partner-application')?.scrollIntoView({behavior:'smooth',block:'start'}),80)
 }
 return <section className="section page ca-partners">
  <div className="ca-partner-hero">
   <div className="ca-partner-hero-copy">
    <span className="kicker"><HeartHandshake size={17}/> CÃONECT PARCEIROS</span>
    <h1>Mais carinho, cuidado e conexões para seu pet. <em>♡</em></h1>
    <p>Encontre estabelecimentos e profissionais do universo pet nas regiões atendidas pelo Cãonect. Uma nova maneira de apoiar quem cuida dos animais.</p>
    <div className="ca-partner-hero-actions"><button type="button" className="primary" onClick={()=>document.getElementById('ca-partner-directory')?.scrollIntoView({behavior:'smooth'})}>Explorar parceiros <ArrowRight size={17}/></button><button type="button" className="secondary" onClick={startRequest}>Quero ser parceiro <Store size={17}/></button></div>
   </div>
   <div className="ca-partner-hero-illustration" aria-hidden="true"><HeartHandshake size={78}/><strong>Juntos pelo bem-estar animal</strong></div>
  </div>

  <div id="ca-partner-directory" className="ca-partner-directory">
   <div className="ca-partner-heading"><div><span className="kicker">PERTO DE VOCÊ</span><h2>Descubra nossos parceiros</h2><p>Filtre por serviço, cidade ou região.</p></div><div className="ca-partner-count"><Store size={20}/><strong>{loading?'—':list.length}</strong><span>parceiros publicados</span></div></div>
   <div className="ca-partner-categories">
    <button className={category==='Todas'?'active':''} type="button" onClick={()=>setCategory('Todas')}><span>🐕</span>Todos</button>
    {PARTNER_CATEGORIES.map(c=><button key={c.id} className={category===c.id?'active':''} type="button" onClick={()=>setCategory(c.id)}><span>{c.icon}</span>{c.label}</button>)}
   </div>
   <div className="ca-partner-filters">
    <label>Pesquisar<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome, serviço ou palavra-chave"/></label>
    <label>Cidade<select value={city} onChange={e=>{setCity(e.target.value);setRegion('')}}><option value="Todas">Todas as cidades</option>{SUPPORTED_CITIES.map(c=><option key={c.city} value={c.city}>{c.label}</option>)}</select></label>
    <label>Região<input value={region} list="ca-partner-region-list" onChange={e=>setRegion(e.target.value)} placeholder="Bairro ou região"/><datalist id="ca-partner-region-list">{(city==='Fernandópolis'?FERNANDOPOLIS_AREAS:RAS).map(x=><option value={x} key={x}/>)}</datalist></label>
    <button type="button" className="secondary" onClick={()=>{setQuery('');setCity('Todas');setCategory('Todas');setRegion('')}}>Limpar filtros</button>
   </div>
   <div className="ca-partner-results"><strong>{filtered.length}</strong> estabelecimento(s) encontrado(s)</div>
   {loadError?<div className="ca-partner-empty" role="alert"><Store size={38}/><h3>Não foi possível carregar o catálogo.</h3><p>{loadError}</p></div>:
    loading?<div className="ca-partner-empty" role="status"><Store size={34}/><h3>Buscando parceiros…</h3></div>:
    filtered.length===0?<div className="ca-partner-empty"><Store size={40}/><h3>{list.length===0?'Estamos preparando nossa rede de parceiros!':'Ainda não encontramos parceiros com esses filtros.'}</h3><p>{list.length===0?'O primeiro estabelecimento poderá aparecer aqui em breve. Tem um negócio pet? Envie sua proposta de parceria.':'Tente outra cidade, categoria ou região para encontrar serviços.'}</p><button type="button" className="secondary" onClick={list.length?()=>{setQuery('');setCity('Todas');setCategory('Todas');setRegion('')}:startRequest}>{list.length?'Ver todos':'Solicitar parceria'} <ArrowRight size={16}/></button></div>:
    <div className="ca-partner-grid">{filtered.map(p=>{
     const insta=instagramLink(p.instagram),site=websiteLink(p.website),whats=p.whatsapp.replace(/\D/g,'')
     const whatsLink=whats.length>=10?'https://wa.me/'+(whats.startsWith('55')?whats:'55'+whats)+'?text='+encodeURIComponent('Olá! Encontrei vocês no Cãonect e gostaria de saber mais sobre os serviços.'):''
     const cat=PARTNER_CATEGORIES.find(c=>c.id===p.category)
     return <article className="ca-partner-card" key={p.id}>
       <div className="ca-partner-card-photo">{p.image_url?<img src={p.image_url} loading="lazy" alt={'Imagem do estabelecimento '+p.name}/>:<div className="ca-partner-placeholder"><span>{cat?.icon||'🐾'}</span><strong>Cãonect Parceiros</strong></div>}</div>
       <div className="ca-partner-card-content">
        <span className="ca-partner-chip">{cat?.icon} {cat?.label||'Serviços pet'}</span>
        <h3>{p.name}</h3>
        <p className="ca-partner-location"><MapPin size={15}/>{p.district} · {p.city}</p>
        <p className="ca-partner-description">{p.description}</p>
        {p.address&&<p className="ca-partner-address">{p.address}</p>}
        <div className="ca-partner-card-actions">
         {whatsLink&&<a href={whatsLink} target="_blank" rel="noopener noreferrer" className="ca-partner-whatsapp"><MessageCircle size={16}/> WhatsApp comercial <ExternalLink size={14}/></a>}
         {site&&<a href={site} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Site</a>}
         {insta&&<a href={insta} target="_blank" rel="noopener noreferrer"><Instagram size={15}/> Instagram</a>}
        </div>
       </div>
      </article>
    })}</div>}
  </div>
  <div className="ca-partner-invite">
   <div><span className="kicker"><Sparkles size={16}/> FAÇA PARTE DESSA REDE</span><h2>Seu negócio pode estar aqui!</h2><p>Clínicas, pet shops, banho e tosa, profissionais independentes e outros negócios do segmento pet são bem-vindos. O cadastro é avaliado pela equipe do Cãonect e, nesta etapa, é gratuito.</p></div>
   <button type="button" className="primary" onClick={startRequest}>Solicitar parceria <ArrowRight size={17}/></button>
  </div>
  {showForm&&<section className="ca-partner-application" id="ca-partner-application">
   <div><span className="kicker"><ClipboardCheck size={16}/> SOLICITAÇÃO DE PARCERIA</span><h2>Conte sobre seu negócio</h2><p>Os dados do formulário serão usados pela equipe do Cãonect para avaliar sua solicitação. O estabelecimento não será publicado automaticamente.</p></div>
   {sent?<div className="ca-partner-success" role="status"><CheckCircle2 size={36}/><h3>Solicitação recebida!</h3><p>Seu cadastro entrou na fila de análise do Cãonect. O envio não significa aprovação ou publicação automática. Nossa equipe poderá entrar em contato com o responsável.</p><button className="secondary" type="button" onClick={()=>{setSent(false);setForm({...emptyApplication})}}>Enviar outra solicitação</button></div>:
    <form className="ca-partner-form" onSubmit={apply}>
      <div className="ca-partner-form-row"><label>Nome do estabelecimento *<input required minLength={3} maxLength={120} value={form.business_name} onChange={e=>change('business_name',e.target.value)} placeholder="Nome comercial"/></label><label>Categoria *<select required value={form.category} onChange={e=>change('category',e.target.value as PartnerCategory)}>{PARTNER_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label></div>
      <div className="ca-partner-form-row"><label>Cidade *<select required value={form.city} onChange={e=>{change('city',e.target.value);change('district','')}}>{SUPPORTED_CITIES.map(c=><option key={c.city} value={c.city}>{c.label}</option>)}</select></label><label>Região / bairro *<input required minLength={2} maxLength={100} list="ca-partner-form-regions" value={form.district} onChange={e=>change('district',e.target.value)} placeholder="Ex.: Taguatinga Norte"/><datalist id="ca-partner-form-regions">{(form.city==='Brasília'?RAS:FERNANDOPOLIS_AREAS).map(a=><option key={a} value={a}/>)}</datalist></label></div>
      <label>Endereço comercial (opcional)<input maxLength={180} value={form.address} onChange={e=>change('address',e.target.value)} placeholder="Rua, número ou referência do estabelecimento"/></label>
      <div className="ca-partner-form-row"><label>Nome do responsável *<input required minLength={2} maxLength={100} value={form.contact_name} onChange={e=>change('contact_name',e.target.value)} autoComplete="name"/></label><label>E-mail para contato *<input required type="email" maxLength={200} value={form.contact_email} onChange={e=>change('contact_email',e.target.value)} autoComplete="email"/></label></div>
      <div className="ca-partner-form-row"><label>WhatsApp comercial *<input required type="tel" minLength={10} maxLength={24} value={form.contact_whatsapp} onChange={e=>change('contact_whatsapp',e.target.value)} placeholder="(61) 99999-9999"/></label><label>CNPJ, se houver<input inputMode="numeric" maxLength={20} value={form.business_cnpj} onChange={e=>change('business_cnpj',e.target.value)} placeholder="Somente para conferência"/></label></div>
      <div className="ca-partner-form-row"><label>Instagram (opcional)<input maxLength={150} value={form.instagram} onChange={e=>change('instagram',e.target.value)} placeholder="@meunegocio"/></label><label>Site (opcional)<input maxLength={350} type="url" value={form.website} onChange={e=>change('website',e.target.value)} placeholder="https://..."/></label></div>
      <label>Fale sobre os serviços oferecidos *<textarea required rows={5} minLength={15} maxLength={1500} value={form.description} onChange={e=>change('description',e.target.value)} placeholder="Quais serviços você oferece? Qual região atende? O que diferencia seu estabelecimento?"/><small>{form.description.length}/1500 caracteres</small></label>
      <label className="ca-partner-hidden" aria-hidden="true">Não preencher<input tabIndex={-1} autoComplete="off" value={form.website_confirm} onChange={e=>change('website_confirm',e.target.value)}/></label>
      <label className="ca-partner-consent"><input type="checkbox" required checked={form.agreed_to_processing} onChange={e=>change('agreed_to_processing',e.target.checked)}/><span>Autorizo o Cãonect a utilizar os dados fornecidos para avaliar a proposta e entrar em contato sobre esta parceria. Sei que somente dados comerciais aprovados poderão aparecer publicamente. *</span></label>
      <p className="ca-partner-privacy"><ShieldCheck size={16}/> Não envie dados pessoais sensíveis, documentos ou senhas. Clínicas e profissionais veterinários estão sujeitos à verificação de suas informações e às regras profissionais aplicáveis.</p>
      {formError&&<p className="ca-partner-error" role="alert">{formError}</p>}
      <button className="primary" type="submit" disabled={sending||!form.agreed_to_processing}>{sending?'Enviando solicitação…':'Enviar para avaliação'} <Send size={17}/></button>
    </form>}
  </section>}
  <p className="ca-partner-disclaimer"><ShieldCheck size={15}/> Os estabelecimentos publicados são independentes. O Cãonect não realiza atendimento veterinário nem garante os serviços de terceiros. Não são exibidos descontos ou cupons sem acordo específico.</p>
 </section>
}
