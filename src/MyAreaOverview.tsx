import {useEffect,useMemo,useState,type ReactNode} from 'react'
import {ArrowRight,Bell,Building2,CalendarDays,CheckCircle2,ClipboardList,Heart,HeartHandshake,House,MapPin,MessageCircle,PawPrint,Pencil,Plus,Search,ShieldCheck,Sparkles,Users} from 'lucide-react'
import {supabase,type PetListing} from './supabase'
import './myArea.css'

export type MyAreaDestination='Explorar'|'Favoritos'|'Adoções'|'Perdidos'|'Match'|'Gestão'|'Mensagens'
type Profile={display_name:string;role:'adopter'|'protector'|'ngo';city:string;district:string}
type Request={id:string;pet_id:string;status:string;intent:'question'|'adoption';created_at:string}
type Favorite={pet_id:string}
type PetPreview={id:string;name:string;image_url:string|null;photo_urls:string[]|null;city:string|null}
type Overview={favorites:number;totalRequests:number;activeRequests:number;completedRequests:number;latest:Request[];favoritesPreview:Favorite[];visiblePets:Record<string,PetPreview>}
type Props={
 userId:string;profile:Profile;pets:PetListing[];
 onNavigate:(page:MyAreaDestination)=>void;
 onEditProfile:()=>void;onSignOut:()=>void;
 onAddPet:()=>void;onManagePets:()=>void
}
const statuses:Record<string,string>={
 pending:'Recebida',in_review:'Em análise',approved:'Aprovada',
 rejected:'Não aprovada',cancelled:'Cancelada',completed:'Adoção concluída'
}
const showDate=(s:string)=>new Date(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}).replace('.','')
const firstName=(value:string)=>value.trim().split(/\s+/)[0]||'você'
const getImage=(pet:{photo_urls?:string[]|null;image_url?:string|null})=>pet.photo_urls?.[0]||pet.image_url||''
const ongoing=['pending','in_review','approved']
const cardValue=(loading:boolean,data:Overview|null,value:number|undefined)=>loading||!data?'—':(value??0).toLocaleString('pt-BR')

export default function MyAreaOverview({userId,profile,pets,onNavigate,onEditProfile,onSignOut,onAddPet,onManagePets}:Props){
 const [overview,setOverview]=useState<Overview|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const isAdopter=profile.role==='adopter'
 const isOng=profile.role==='ngo'
 useEffect(()=>{
  if(!supabase||!userId)return
  const client=supabase
  let live=true
  const load=async()=>{
   setLoading(true);setError('')
   const filterField=isAdopter?'adopter_id':'owner_id'
   try{
    const [all,active,completed,latest,favorites]=await Promise.all([
     client.from('adoption_requests').select('id',{count:'exact',head:true}).eq(filterField,userId).eq('intent','adoption'),
     client.from('adoption_requests').select('id',{count:'exact',head:true}).eq(filterField,userId).eq('intent','adoption').in('status',ongoing),
     client.from('adoption_requests').select('id',{count:'exact',head:true}).eq(filterField,userId).eq('intent','adoption').eq('status','completed'),
     client.from('adoption_requests').select('id,pet_id,intent,status,created_at').eq(filterField,userId).order('created_at',{ascending:false}).limit(5),
     client.from('pet_favorites').select('pet_id',{count:'exact'}).eq('user_id',userId).order('created_at',{ascending:false}).limit(4)
    ])
    const failed=[all,active,completed,latest,favorites].find(r=>r.error)
    if(failed?.error)throw failed.error
    const latestRows=(latest.data||[]) as Request[]
    const favoritesRows=(favorites.data||[]) as Favorite[]
    const ids=[...new Set([...latestRows.map(r=>r.pet_id),...favoritesRows.map(f=>f.pet_id)])]
    let visiblePets:Record<string,PetPreview>={}
    if(ids.length){
     const {data:found,error:petsError}=await client.from('pets').select('id,name,image_url,photo_urls,city').in('id',ids)
     if(petsError)throw petsError
     visiblePets=Object.fromEntries(((found||[]) as PetPreview[]).map(p=>[p.id,p]))
    }
    if(live){
     setOverview({favorites:favorites.count??0,totalRequests:all.count??0,activeRequests:active.count??0,completedRequests:completed.count??0,latest:latestRows,favoritesPreview:favoritesRows,visiblePets})
    }
   }catch{
    if(live){setError('Não foi possível carregar todos os indicadores agora. Suas funcionalidades continuam disponíveis.');setOverview(null)}
   }finally{if(live)setLoading(false)}
  }
  void load()
  return()=>{live=false}
 },[userId,isAdopter])

 const ownPetMap=useMemo(()=>Object.fromEntries(pets.map(p=>[p.id,p])),[pets])
 const available=pets.filter(p=>p.status==='available'&&p.review_status==='approved').length
 const adoptedDeclared=pets.filter(p=>p.status==='adopted').length
 const pendingReview=pets.filter(p=>p.review_status==='pending').length
 const metrics:{title:string;value:string;description:string;icon:ReactNode;go?:MyAreaDestination}[]=isAdopter?[
  {title:'Meus favoritos',value:cardValue(loading,overview,overview?.favorites),description:'Animais que chamaram sua atenção',icon:<Heart/>,go:'Favoritos'},
  {title:'Pedidos enviados',value:cardValue(loading,overview,overview?.totalRequests),description:'Solicitações de adoção',icon:<ClipboardList/>,go:'Adoções'},
  {title:'Em andamento',value:cardValue(loading,overview,overview?.activeRequests),description:'Aguardando uma definição',icon:<MessageCircle/>,go:'Adoções'},
  {title:'Adoções concluídas',value:cardValue(loading,overview,overview?.completedRequests),description:'Pelo processo do Cãonect',icon:<House/>,go:'Adoções'}
 ]:[
  {title:'Animais cadastrados',value:pets.length.toLocaleString('pt-BR'),description:isOng?'Na sua conta':'Sob sua responsabilidade',icon:<PawPrint/>},
  {title:'Disponíveis',value:available.toLocaleString('pt-BR'),description:'Anúncios publicados e aprovados',icon:<HeartHandshake/>},
  {title:'Pedidos ativos',value:cardValue(loading,overview,overview?.activeRequests),description:'Nos seus anúncios',icon:<ClipboardList/>,go:'Adoções'},
  {title:'Marcados adotados',value:adoptedDeclared.toLocaleString('pt-BR'),description:'Status declarado pelo responsável',icon:<CheckCircle2/>}
 ]
 const recent=useMemo(()=>{
  const requests=(overview?.latest||[]).map(r=>({
   id:r.id,date:r.created_at,
   title:r.intent==='question'?'Conversa iniciada':'Solicitação de adoção',
   detail:((overview?.visiblePets||{})[r.pet_id]?.name||ownPetMap[r.pet_id]?.name||'Animal do pedido'),
   status:statuses[r.status]||'Em andamento',kind:'request' as const
  }))
  const published=isAdopter?[]:pets.slice(0,5).map(p=>({
   id:p.id,date:p.created_at,title:'Animal cadastrado',detail:p.name,
   status:p.review_status==='pending'?'Aguardando revisão':p.status==='available'?'Disponível':p.status==='reserved'?'Reservado':'Adotado (declarado)',kind:'pet' as const
  }))
  return [...requests,...published].sort((a,b)=>new Date(b.date).getTime()-new Date(a.date).getTime()).slice(0,4)
 },[overview,pets,ownPetMap,isAdopter])

 const mainAction=isAdopter
  ?(overview?.activeRequests?{title:'Acompanhe sua adoção',detail:'Você tem solicitações em andamento. Veja o status e converse com o responsável.',label:'Ver minhas solicitações',target:'Adoções' as MyAreaDestination}
   :overview?.favorites?{title:'Seus favoritos estão esperando',detail:'Revisite os animais que você salvou e conheça suas histórias.',label:'Abrir favoritos',target:'Favoritos' as MyAreaDestination}
   :{title:'Seu encontro pode começar hoje',detail:'Encontre animais disponíveis em sua região e dê o primeiro passo.',label:'Explorar animais',target:'Explorar' as MyAreaDestination})
  :isOng
   ?{title:'Sua ONG tem uma central de gestão',detail:'Acompanhe todos os animais da instituição, equipe, solicitações e relatórios em um só lugar.',label:'Abrir Cãonect Gestão',target:'Gestão' as MyAreaDestination}
   :overview?.activeRequests
    ?{title:'Há solicitações aguardando sua atenção',detail:'Converse com as pessoas interessadas e acompanhe os próximos passos.',label:'Ver solicitações',target:'Adoções' as MyAreaDestination}
    :{title:pets.length?'Mantenha seus anúncios atualizados':'Ajude um animal a encontrar um lar',detail:pets.length?'Atualize fotos, descrições e compartilhe os anúncios disponíveis.':'Cadastre seu primeiro pet e comece a divulgar para adoção.',label:pets.length?'Gerenciar meus animais':'Cadastrar um animal',target:null}

 const actions:{title:string;description:string;icon:ReactNode;act:()=>void}[]=isAdopter?[
  {title:'Explorar animais',description:'Conhecer pets disponíveis',icon:<Search/>,act:()=>onNavigate('Explorar')},
  {title:'Meu Match',description:'Descobrir animais compatíveis',icon:<Sparkles/>,act:()=>onNavigate('Match')},
  {title:'Meus favoritos',description:'Rever os animais salvos',icon:<Heart/>,act:()=>onNavigate('Favoritos')},
  {title:'Conversas e adoções',description:'Acompanhar solicitações',icon:<MessageCircle/>,act:()=>onNavigate('Adoções')}
 ]:[
  {title:'Cadastrar um pet',description:'Criar um novo anúncio',icon:<Plus/>,act:onAddPet},
  {title:'Meus animais',description:'Editar e divulgar anúncios',icon:<PawPrint/>,act:onManagePets},
  {title:'Conversas e adoções',description:'Responder interessados',icon:<MessageCircle/>,act:()=>onNavigate('Adoções')},
  {title:isOng?'Gestão da ONG':'Animais perdidos',description:isOng?'Indicadores e equipe':'Ajudar a reencontrar famílias',icon:isOng?<Building2/>:<HeartHandshake/>,act:()=>onNavigate(isOng?'Gestão':'Perdidos')}
 ]

 return <div className="myarea2">
  <section className="myarea2-hero" aria-label="Visão geral da minha conta">
   <div className="myarea2-hero-copy">
    <span className="myarea2-eyebrow"><ShieldCheck size={15}/> SUA CENTRAL · {isAdopter?'ADOTANTE':isOng?'ONG':'PROTETOR'}</span>
    <h2>Olá, {firstName(profile.display_name)}! <span>♡</span></h2>
    <p>{isAdopter?'Seu próximo grande encontro começa por aqui. Acompanhe seus interesses e cada passo da sua jornada.':isOng?'Organize suas ações de proteção e acompanhe sua atuação no Cãonect.':'Cada animal tem uma história. Acompanhe seus anúncios, pedidos e oportunidades de adoção.'}</p>
    <div className="myarea2-location"><MapPin size={15}/>{[profile.district,profile.city].filter(Boolean).join(' · ')||'Seu espaço no Cãonect'}</div>
    <div className="myarea2-hero-buttons">
     <button type="button" className="myarea2-button-primary" onClick={()=>isAdopter?onNavigate('Explorar'):isOng?onNavigate('Gestão'):onAddPet()}>
      {isAdopter?'Encontrar meu pet':isOng?'Cãonect Gestão':'Cadastrar pet'} <ArrowRight size={16}/>
     </button>
     <button type="button" className="myarea2-button-light" onClick={onEditProfile}><Pencil size={15}/> Editar meu perfil</button>
     <button type="button" className="myarea2-button-light" onClick={()=>onNavigate('Mensagens')}><MessageCircle size={15}/> Mensagens da equipe</button>
     <button type="button" className="myarea2-signout" onClick={onSignOut}>Sair da conta</button>
    </div>
   </div>
   <div className="myarea2-hero-art" aria-hidden="true"><div className="myarea2-art-circle"><PawPrint size={74} strokeWidth={1.4}/><strong>Encontros que viram família</strong></div></div>
  </section>

  <section className="myarea2-section" aria-label="Indicadores da minha conta">
   <div className="myarea2-section-heading"><div><span className="myarea2-label">VISÃO GERAL</span><h3>Meu espaço em números</h3></div><span className="myarea2-small-note">Dados da sua conta</span></div>
   <div className="myarea2-stats">{metrics.map((stat,i)=><button key={stat.title} type="button" className="myarea2-stat" onClick={()=>stat.go?onNavigate(stat.go):!isAdopter&&onManagePets()} aria-label={stat.title+(stat.go?' — abrir seção':' — ver meus animais')}>
     <span className={'myarea2-stat-icon myarea2-stat-icon-'+i}>{stat.icon}</span>
     <span className="myarea2-stat-value">{stat.value}</span><span className="myarea2-stat-title">{stat.title}</span>
     <span className="myarea2-stat-desc">{stat.description}</span>
    </button>)}</div>
   {error&&<p role="status" className="myarea2-error">{error}</p>}
  </section>

  <div className="myarea2-columns">
   <section className="myarea2-panel myarea2-history">
    <div className="myarea2-section-heading"><div><span className="myarea2-label">MINHA JORNADA</span><h3>Atividade recente</h3></div><button type="button" className="myarea2-text-action" onClick={()=>onNavigate('Adoções')}>Ver adoções <ArrowRight size={15}/></button></div>
    {loading?<div className="myarea2-empty">Carregando atividades...</div>:
     recent.length?<div className="myarea2-timeline">{recent.map(item=><div className="myarea2-timeline-item" key={item.kind+item.id}>
       <span className="myarea2-timeline-icon">{item.kind==='pet'?<PawPrint size={17}/>:<MessageCircle size={17}/>}</span>
       <div><strong>{item.title}</strong><p>{item.detail}</p><small>{showDate(item.date)} · {item.status}</small></div>
      </div>)}</div>
     :<div className="myarea2-empty"><CalendarDays size={27}/><strong>Nenhuma atividade registrada ainda</strong><p>{isAdopter?'Quando você iniciar uma conversa ou solicitar uma adoção, ela aparecerá aqui.':'Cadastre um animal ou receba um interessado para ver sua atividade aqui.'}</p></div>}
    <div className="myarea2-panel-bottom"><button type="button" className="myarea2-text-action" onClick={()=>onNavigate('Adoções')}>Abrir conversas e adoções <ArrowRight size={15}/></button></div>
   </section>

   <div className="myarea2-sidebar">
    <section className="myarea2-panel myarea2-next">
     <span className="myarea2-label"><Bell size={14}/> SEU PRÓXIMO PASSO</span>
     <h3>{mainAction.title}</h3><p>{mainAction.detail}</p>
     <button type="button" className="myarea2-button-primary" onClick={()=>mainAction.target?onNavigate(mainAction.target):(pets.length?onManagePets():onAddPet())}>{mainAction.label} <ArrowRight size={16}/></button>
     {!isAdopter&&pendingReview>0&&<small className="myarea2-review-note">{pendingReview} anúncio(s) aguardando revisão do Cãonect.</small>}
    </section>
    <section className="myarea2-panel myarea2-tools"><span className="myarea2-label">ACESSO RÁPIDO</span><h3>Minhas ferramentas</h3><div className="myarea2-tool-grid">
     {actions.map(action=><button key={action.title} type="button" onClick={action.act}><span>{action.icon}</span><strong>{action.title}</strong><small>{action.description}</small><ArrowRight className="myarea2-tool-arrow" size={15}/></button>)}
    </div></section>
   </div>
  </div>

  {isAdopter?<section className="myarea2-panel myarea2-collection">
    <div className="myarea2-section-heading"><div><span className="myarea2-label">GUARDADOS NO CORAÇÃO</span><h3>Favoritos recentes</h3></div><button type="button" className="myarea2-text-action" onClick={()=>onNavigate('Favoritos')}>Ver todos <ArrowRight size={15}/></button></div>
    {loading?<p>Carregando favoritos...</p>:overview?.favoritesPreview.length?<div className="myarea2-pet-list">
     {overview.favoritesPreview.map(f=>{const pet=overview.visiblePets[f.pet_id];return <button type="button" key={f.pet_id} onClick={()=>onNavigate('Favoritos')} className="myarea2-pet">
      <span className="myarea2-pet-image">{pet&&getImage(pet)?<img src={getImage(pet)} alt={pet.name}/>:<PawPrint size={24}/>}</span>
      <span><strong>{pet?.name||'Animal salvo'}</strong><small>{pet?.city||'Ver detalhes e disponibilidade'}</small></span>
      <ArrowRight size={16}/></button>})}</div>
    :<div className="myarea2-empty"><Heart size={25}/><strong>Seu coração ainda tem espaço</strong><p>Salve os animais de que gostar para encontrá-los facilmente depois.</p><button type="button" className="myarea2-button-light" onClick={()=>onNavigate('Explorar')}>Explorar pets <ArrowRight size={15}/></button></div>}
   </section>:
   <section className="myarea2-panel myarea2-collection" id="myarea-pets-summary">
    <div className="myarea2-section-heading"><div><span className="myarea2-label">SEUS ANIMAIS</span><h3>Anúncios recentes</h3></div><button type="button" className="myarea2-text-action" onClick={onManagePets}>Ver e gerenciar todos <ArrowRight size={15}/></button></div>
    {pets.length?<div className="myarea2-pet-list">{pets.slice(0,4).map(p=><button type="button" className="myarea2-pet" key={p.id} onClick={onManagePets}>
      <span className="myarea2-pet-image">{getImage(p)?<img src={getImage(p)} alt={p.name}/>:<PawPrint size={24}/>}</span>
      <span><strong>{p.name}</strong><small>{p.review_status==='pending'?'Em revisão':p.status==='available'?'Disponível para adoção':p.status==='reserved'?'Reservado':'Adotado (declarado)'}</small></span><ArrowRight size={16}/></button>)}</div>:
     <div className="myarea2-empty"><PawPrint size={25}/><strong>Que tal divulgar seu primeiro animal?</strong><p>Seu anúncio poderá chegar a pessoas procurando um novo amigo.</p><button type="button" className="myarea2-button-light" onClick={onAddPet}>Cadastrar animal <Plus size={15}/></button></div>}
    {isOng&&<div className="myarea2-org-link"><Building2 size={20}/><div><strong>Os animais da equipe ficam no Cãonect Gestão</strong><p>Esta lista reúne somente anúncios cadastrados na sua conta.</p></div><button type="button" onClick={()=>onNavigate('Gestão')}>Abrir Gestão <ArrowRight size={15}/></button></div>}
   </section>}
  <p className="myarea2-privacy"><ShieldCheck size={14}/> Somente informações da sua conta. Conversas e questionários permanecem protegidos pelas permissões do Cãonect.</p>
 </div>
}
