import {useEffect,useRef,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {Heart,Search,House,UserRound,ClipboardList,ArrowRight,ShieldCheck,Sparkles,X,Menu,PawPrint,MessageCircle,HeartHandshake} from 'lucide-react'
import CommunityPets from './CommunityPets'
import OrgManagement from './OrgManagement'
import LostFound from './LostFound'
import AdminPanel from './AdminPanel'
import Partners from './Partners'
import SupportCenter from './SupportCenter'
import MessageContactChannels from './MessageContactChannels'
import FloatingSupport from './FloatingSupport'
import {supabase} from './supabase'
import MatchCaonect from './MatchCaonect'
import ActivityFeed from './ActivityFeed'
import './activity.css'
import './gallery.css'
import {RAS} from './dfRegions'
import {SUPPORTED_CITIES,FERNANDOPOLIS_AREAS} from './supportedLocations'
import {ANIMAL_CATEGORIES} from './animalCategories'
import Portal from './Portal'
import {Conversations,useCurrentUser} from './Interactions'
import './style.css'
import './interactions.css'

type Page='Início'|'Explorar'|'Parceiros'|'Perdidos'|'Match'|'Favoritos'|'Adoções'|'Perfil'|'Mensagens'|'Gestão'|'Admin'
const pageFromUrl=():Page=>{
 const params=new URLSearchParams(window.location.search)
 return params.get('pagina')==='parceiros'?'Parceiros':params.get('pagina')==='mensagens'?'Mensagens':params.has('convite')||params.get('pagina')==='gestao'?'Gestão':params.has('alert')||params.get('pagina')==='perdidos-encontrados'?'Perdidos':params.has('pet')?'Explorar':params.get('pagina')==='admin'?'Admin':'Início'
}
const nav:{name:Page;icon:ReactNode}[]=[{name:'Início',icon:<House/>},{name:'Explorar',icon:<Search/>},{name:'Parceiros',icon:<HeartHandshake/>},{name:'Perdidos',icon:<HeartHandshake/>},{name:'Match',icon:<Sparkles/>},{name:'Favoritos',icon:<Heart/>},{name:'Adoções',icon:<ClipboardList/>},{name:'Perfil',icon:<UserRound/>}]
function App(){
 const [page,setPage]=useState<Page>(pageFromUrl)
 const [cityFilter,setCityFilter]=useState('Todas')
 const [query,setQuery]=useState(''),[location,setLocation]=useState(''),[species,setSpecies]=useState('Todos'),[size,setSize]=useState('Todos'),[menu,setMenu]=useState(false)
 const user=useCurrentUser()
 const [isAdmin,setIsAdmin]=useState(false)
 const [adminFocusMessages,setAdminFocusMessages]=useState(false)
 const [supportUnread,setSupportUnread]=useState(0)
 const [inboxRefresh,setInboxRefresh]=useState(0)
 const [supportToast,setSupportToast]=useState<string|null>(null)
 const notifySeen=useRef<{userId:string;lastId:number;initialized:boolean}>({userId:'',lastId:0,initialized:false})
 useEffect(()=>{
  if(!user||!supabase){setIsAdmin(false);return}
  let active=true
  supabase.rpc('caonect_admin_is_admin').then(({data,error})=>{
   if(active)setIsAdmin(!error&&data===true)
  })
  return()=>{active=false}
 },[user?.id])
 const userNav=user?[...nav,{name:'Mensagens' as Page,icon:<MessageCircle/>},{name:'Gestão' as Page,icon:<HeartHandshake/>}]:nav
 const appNav=isAdmin?[...userNav,{name:'Admin' as Page,icon:<ShieldCheck/>}]:userNav
 useEffect(()=>{
  if(!user||!supabase){
   setSupportUnread(0);setSupportToast(null)
   notifySeen.current={userId:'',lastId:0,initialized:false}
   return
  }
  if(notifySeen.current.userId!==user.id){
   notifySeen.current={userId:user.id,lastId:0,initialized:false}
  }
  let live=true
  const client=supabase
  const poll=async()=>{
   const {data,error}=await client.rpc('caonect_support_notification_snapshot')
   if(!live||error||!data)return
   const unread=Math.max(0,Number(data.unread)||0)
   const lastId=Math.max(0,Number(data.latest_id)||0)
   setSupportUnread(unread)
   const previous=notifySeen.current
   if(!previous.initialized){
    if(unread>0)setSupportToast(unread===1?'Você tem uma mensagem não lida no Cãonect.':'Você tem '+unread+' mensagens não lidas no Cãonect.')
    notifySeen.current={userId:user.id,lastId,initialized:true}
   }else if(lastId>previous.lastId&&unread>0){
    const body=isAdmin?'Um usuário respondeu à sua conversa.':'A equipe Cãonect respondeu à sua mensagem.'
    setSupportToast(body)
    if(typeof Notification!=='undefined'&&Notification.permission==='granted'&&document.hidden){
     const alert=new Notification('Cãonect · Nova mensagem',{body,tag:'caonect-mensagem'})
     alert.onclick=()=>{window.focus();setPage(isAdmin?'Admin':'Mensagens');alert.close()}
    }
    notifySeen.current={...previous,lastId}
   }
  }
  void poll()
  const interval=window.setInterval(()=>void poll(),20000)
  const onFocus=()=>void poll()
  window.addEventListener('focus',onFocus)
  return()=>{live=false;window.clearInterval(interval);window.removeEventListener('focus',onFocus)}
 },[user?.id,isAdmin,inboxRefresh])
 useEffect(()=>{
  const onBack=()=>setPage(pageFromUrl())
  window.addEventListener('popstate',onBack)
  return()=>window.removeEventListener('popstate',onBack)
 },[])
 const go=(p:Page,options?:{adminMessages?:boolean})=>{
  setAdminFocusMessages(Boolean(options?.adminMessages))
  if(p==='Perdidos'){
   const url=new URL(window.location.href)
   url.searchParams.delete('alert');url.searchParams.delete('pet');url.searchParams.set('pagina','perdidos-encontrados')
   window.history.pushState({},'',url.pathname+url.search)
  }else{
   const url=new URL(window.location.href)
   if(p==='Admin')url.searchParams.set('pagina','admin')
   else if(p==='Parceiros')url.searchParams.set('pagina','parceiros')
   else if(p==='Gestão')url.searchParams.set('pagina','gestao')
   else if(p==='Mensagens')url.searchParams.set('pagina','mensagens')
   else url.searchParams.delete('pagina')
   url.searchParams.delete('alert');url.searchParams.delete('pet');url.searchParams.delete('convite')
   window.history.pushState({},'',url.pathname+url.search)
  }
  setPage(p);setMenu(false);window.scrollTo({top:0,behavior:'smooth'})
 }
 const cardProps={user,onLogin:()=>go('Perfil'),onChat:()=>go('Adoções')}
 const mobileNav=appNav.filter(n=>['Início','Explorar','Perdidos','Adoções','Perfil','Mensagens'].includes(n.name))
 const selectCity=(value:string)=>{setCityFilter(value);setLocation('')}
 const exploreMatch=(petName:string,city?:string)=>{setQuery(petName);setCityFilter(city||'Todas');setLocation('');setSpecies('Todos');setSize('Todos');go('Explorar')}
 return <div className="app">
 <header className="header"><div className="header-inner"><button className="brand" onClick={()=>go('Início')}><span className="brand-icon"><img src={import.meta.env.BASE_URL+'brand-logo.svg'} alt="Cãonect"/></span><span><strong>Cãonect</strong><small>Encontros que viram família</small></span></button><nav className="desktop-nav">{appNav.map(n=><button key={n.name} className={page===n.name?'active':''} onClick={()=>go(n.name)}>{n.name}{n.name==='Mensagens'&&supportUnread>0&&<span className="ca-support-badge">{supportUnread>99?'99+':supportUnread}</span>}</button>)}</nav><button className="header-help" onClick={()=>go('Perfil')}>{user?'Minha conta':'Quero ajudar'} <Heart size={16}/></button><button className="menu-toggle" onClick={()=>setMenu(!menu)} aria-label="Abrir menu">{menu?<X/>:<Menu/>}</button></div>{menu&&<nav className="mobile-drop">{appNav.map(n=><button key={n.name} onClick={()=>go(n.name)}>{n.name}{n.name==='Mensagens'&&supportUnread>0?' ('+supportUnread+')':''}</button>)}</nav>}</header>
 <main>
 {page==='Início'&&<><section className="hero"><div className="hero-inner"><div><span className="eyebrow"><Sparkles size={16}/> ADOÇÃO COM PROPÓSITO</span><h1>Um encontro pode <em>mudar duas vidas.</em></h1><p>Seu novo melhor amigo pode estar mais perto do que você imagina. Conheça animais reais esperando um lar.</p><div className="hero-actions"><button className="primary" onClick={()=>go('Explorar')}>Encontrar meu pet <ArrowRight size={18}/></button><button className="secondary" onClick={()=>go('Perfil')}>Quero divulgar um pet</button></div><div className="proof"><span><ShieldCheck size={17}/> Adoção responsável</span><span><Heart size={17}/> Conexões reais</span></div></div><div className="hero-photo"><div className="hero-illustration"><PawPrint size={115}/><span>Uma nova amizade começa aqui ♡</span></div><div className="floating">♥ Um novo amigo te espera!</div></div></div></section>
 <section className="search-wrap"><div className="search-panel"><h2>Quem você está procurando?</h2><div className="search-fields"><label>Nome ou característica<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ex.: dócil, curioso..." onKeyDown={e=>e.key==='Enter'&&go('Explorar')}/></label><label>Cidade<select value={cityFilter} onChange={e=>selectCity(e.target.value)}><option value="Todas">Todas as cidades</option>{SUPPORTED_CITIES.map(c=><option value={c.city} key={c.city}>{c.label}</option>)}</select></label>{cityFilter==='Brasília'&&<label>Região Administrativa<select value={location} onChange={e=>setLocation(e.target.value)}><option value="">Todas as regiões</option>{RAS.map(ra=><option key={ra} value={ra}>{ra}</option>)}</select></label>}{cityFilter==='Fernandópolis'&&<label>Bairro / região<input list="caonect-areas-home" placeholder="Todos ou digite um bairro" value={location} onChange={e=>setLocation(e.target.value)}/><datalist id="caonect-areas-home">{FERNANDOPOLIS_AREAS.map(area=><option key={area} value={area}/>)}</datalist></label>}<button className="primary" onClick={()=>go('Explorar')}>Buscar pets <Search size={17}/></button></div></div></section>
 <section className="lf-home-promo"><div className="section"><div><span className="kicker">AJUDE A REENCONTRAR</span><h2>Perdeu ou encontrou um pet?</h2><p>Divulgue um alerta na Central de Perdidos e Encontrados. Cada compartilhamento pode ajudar uma família.</p></div><button className="primary" onClick={()=>go('Perdidos')}>Abrir central <HeartHandshake size={18}/></button></div></section>
 <section className="section animal-categories"><span className="kicker">TODAS AS FORMAS DE AMOR</span><h2>Quem espera por um lar?</h2><div className="category-buttons">{ANIMAL_CATEGORIES.map(c=><button key={c.id} type="button" onClick={()=>{setSpecies(c.id);setQuery('');go('Explorar')}}><span>{c.emoji}</span><strong>{c.label}</strong></button>)}</div><small>Espécies que exigem documentação e revisão só aparecem após aprovação do anúncio.</small></section>
 <section className="section"><div className="section-heading"><div><span className="kicker">CONHEÇA NOSSOS AMIGOS</span><h2>Esperando por você ♡</h2><p>Animais reais cadastrados por protetores e ONGs.</p></div><button className="link-button" onClick={()=>go('Explorar')}>Ver todos <ArrowRight size={18}/></button></div><CommunityPets mode="featured" limit={4} {...cardProps}/></section><ActivityFeed/><section className="ca-partner-home-promo"><div className="section"><div><span className="kicker">CÃONECT PARCEIROS</span><h2>Mais cuidado para seu melhor amigo</h2><p>Encontre pet shops, clínicas e serviços de confiança para conhecer. Tem um negócio pet? Solicite uma parceria gratuita.</p></div><button className="primary" onClick={()=>go('Parceiros')}>Conhecer parceiros <HeartHandshake size={18}/></button></div></section>
 <section className="match-home-banner"><div className="section"><div><span className="kicker">SEU NOVO MELHOR AMIGO</span><h2>Não sabe por onde começar?</h2><p>Responda algumas perguntas sobre sua rotina e descubra animais para conhecer melhor.</p></div><button className="primary" onClick={()=>go('Match')}>Fazer meu Match <Sparkles size={17}/></button></div></section><section className="how"><div className="section"><span className="kicker">SIMPLES COMO UM ABRAÇO</span><h2>Como funciona a adoção?</h2><div className="steps"><article><Search size={34}/><h3>1. Encontre</h3><p>Explore animais cadastrados por protetores e ONGs.</p></article><article><MessageCircle size={34}/><h3>2. Conecte-se</h3><p>Converse com o responsável de forma privada.</p></article><article><House size={34}/><h3>3. Acolha</h3><p>Converse sobre os próximos passos da adoção responsável.</p></article></div></div></section></>}
 {page==='Explorar'&&<section className="section page"><span className="kicker">UM AMIGO PARA CADA JEITO</span><h1>Encontre seu par de patas</h1><p>Animais de Brasília e Fernandópolis, atualizados pelos responsáveis.</p><div className="filters"><input placeholder="Nome ou personalidade" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Categoria animal" value={species} onChange={e=>setSpecies(e.target.value)}><option value="Todos">Todas as categorias</option>{ANIMAL_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}</select><select aria-label="Porte" value={size} onChange={e=>setSize(e.target.value)}><option value="Todos">Todos os portes</option><option>Pequeno</option><option>Médio</option><option>Grande</option></select><select aria-label="Cidade" value={cityFilter} onChange={e=>selectCity(e.target.value)}><option value="Todas">Todas as cidades</option>{SUPPORTED_CITIES.map(c=><option key={c.city} value={c.city}>{c.label}</option>)}</select>{cityFilter==='Brasília'?<select aria-label="Região Administrativa" value={location} onChange={e=>setLocation(e.target.value)}><option value="">Todas as RAs do DF</option>{RAS.map(ra=><option key={ra} value={ra}>{ra}</option>)}</select>:cityFilter==='Fernandópolis'?<><input aria-label="Bairro em Fernandópolis" list="caonect-areas-explore" placeholder="Todos os bairros ou digite outro" value={location} onChange={e=>setLocation(e.target.value)}/><datalist id="caonect-areas-explore">{FERNANDOPOLIS_AREAS.map(area=><option key={area} value={area}/>)}</datalist></>:null}<button className="secondary" onClick={()=>{setQuery('');setLocation('');setCityFilter('Todas');setSpecies('Todos');setSize('Todos')}}>Limpar</button></div><CommunityPets mode="explore" cityFilter={cityFilter} query={query} location={location} species={species} size={size} {...cardProps}/></section>}
 {page==='Parceiros'&&<Partners/>}
 {page==='Perdidos'&&<LostFound user={user} onLogin={()=>go('Perfil')}/>}
 {page==='Match'&&<MatchCaonect onExplore={exploreMatch}/>}
 {page==='Favoritos'&&<section className="section page"><span className="kicker">GUARDADOS NO CORAÇÃO</span><h1>Meus favoritos</h1><p>{user?'Seus pets favoritos estão salvos na sua conta.':'Entre na sua conta para salvar seus pets favoritos.'}</p>{!user&&<button className="primary" onClick={()=>go('Perfil')}>Entrar ou cadastrar</button>}<CommunityPets mode="favorites" {...cardProps}/></section>}
 {page==='Adoções'&&<Conversations user={user} onLogin={()=>go('Perfil')}/>}
 {page==='Perfil'&&<Portal onNavigate={go}/>}
 {page==='Mensagens'&&<div className="section page ca-messages-page"><div className="ca-messages-content"><SupportCenter user={user} onLogin={()=>go('Perfil')} onUpdate={()=>setInboxRefresh(v=>v+1)}/><MessageContactChannels/></div></div>}
 {page==='Gestão'&&<OrgManagement user={user} onLogin={()=>go('Perfil')}/>}
 {page==='Admin'&&<AdminPanel user={user} onLogin={()=>go('Perfil')} defaultMessages={adminFocusMessages}/>}
 </main>
 {supportToast&&<div className="ca-message-toast" role="status" aria-live="polite">
   <span className="ca-message-toast-icon"><MessageCircle size={19}/></span>
   <span>{supportToast}</span>
   <button type="button" className="ca-message-toast-open" onClick={()=>{setSupportToast(null);go(isAdmin?'Admin':'Mensagens',isAdmin?{adminMessages:true}:undefined)}}>Ver mensagem</button>
   <button type="button" className="ca-message-toast-close" onClick={()=>setSupportToast(null)} aria-label="Dispensar aviso"><X size={17}/></button>
  </div>}
 <FloatingSupport
   user={user}
   isAdmin={isAdmin}
   unread={supportUnread}
   onLogin={()=>go('Perfil')}
   onAdmin={()=>go('Admin',{adminMessages:true})}
   onUpdate={()=>setInboxRefresh(v=>v+1)}
 />
 <footer><div className="footer-brand"><img src={import.meta.env.BASE_URL+'brand-logo.svg'} alt="Cão e gato do Cãonect"/><strong>Cãonect ♡</strong></div><span>Encontros que viram família · Adoção responsável</span></footer>
 <nav className="bottom-nav" style={{gridTemplateColumns:`repeat(${mobileNav.length},minmax(0,1fr))`}}>{mobileNav.map(n=><button className={page===n.name?'active':''} key={n.name} onClick={()=>go(n.name)}>{n.icon}{n.name==='Mensagens'&&supportUnread>0&&<span className="ca-support-badge">{supportUnread>99?'99+':supportUnread}</span>}<small>{n.name}</small></button>)}</nav>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
