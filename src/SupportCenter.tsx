import {useCallback,useEffect,useState,type FormEvent} from 'react'
import type {User} from '@supabase/supabase-js'
import {Archive,CheckCircle2,Inbox,LockKeyhole,MessageCircle,Plus,RefreshCw,Send,ShieldCheck,Users} from 'lucide-react'
import {supabase} from './supabase'
import './supportCenter.css'

type Thread={
 id:string;recipient_id:string;display_name:string;role:string;
 city:string;district:string;preview:string|null;last_sender:'admin'|'user'|null;
 status:'open'|'closed';closed_at:string|null;updated_at:string;unread:number
}
type Message={id:number;sender_kind:'admin'|'user';body:string;created_at:string;read_at:string|null}
type Conversation={
 recipient_id:string;name:string;thread_id:string|null;
 status:'open'|'closed'|'none';closed_at:string|null;messages:Message[]
}
type Props={
 user:User|null;admin?:boolean;targetId?:string|null;
 onLogin?:()=>void;onUpdate?:()=>void
}
const when=(raw:string)=>new Date(raw).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).replace('.','')

export default function SupportCenter({user,admin=false,targetId=null,onLogin,onUpdate}:Props){
 const [threads,setThreads]=useState<Thread[]>([])
 const [recipientId,setRecipientId]=useState<string|null>(admin?targetId:user?.id||null)
 const [threadId,setThreadId]=useState<string|null>(null)
 const [conversation,setConversation]=useState<Conversation|null>(null)
 const [draft,setDraft]=useState('')
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [tick,setTick]=useState(0)
 const [browserAlerts,setBrowserAlerts]=useState<'unsupported'|NotificationPermission>(()=>typeof Notification==='undefined'?'unsupported':Notification.permission)
 const refresh=useCallback(()=>setTick(n=>n+1),[])

 useEffect(()=>{
  if(admin&&targetId){setRecipientId(targetId);setThreadId(null)}
 },[admin,targetId])
 useEffect(()=>{
  if(!admin){setRecipientId(user?.id||null);setThreadId(null)}
 },[admin,user?.id])
 useEffect(()=>{
  if(!user||!supabase){setThreads([]);setLoading(false);return}
  let live=true
  const load=async()=>{
   const {data,error:loadError}=await supabase!.rpc('caonect_support_list')
   if(!live)return
   if(loadError)setError('Não foi possível carregar as mensagens: '+loadError.message)
   else{
    const rows=(Array.isArray(data)?data:[]) as Thread[]
    setThreads(rows)
    setThreadId(current=>{
     if(current&&rows.some(t=>t.id===current))return current
     const candidate=admin?
      (targetId?rows.find(t=>t.recipient_id===targetId&&t.status==='open')||
        rows.find(t=>t.recipient_id===targetId):undefined)||rows[0]
      :rows.find(t=>t.status==='open')||rows[0]
     if(candidate){setRecipientId(candidate.recipient_id);return candidate.id}
     setRecipientId(admin?targetId||null:user.id)
     return null
    })
   }
   setLoading(false)
  }
  void load()
  return()=>{live=false}
 },[user?.id,admin,tick,targetId])

 useEffect(()=>{
  if(!user||!supabase||!recipientId){setConversation(null);return}
  let live=true
  setConversation(null)
  const args=threadId?
    {name:'caonect_support_open_thread',data:{p_thread_id:threadId}}:
    {name:'caonect_support_open',data:{p_recipient:admin?recipientId:null}}
  supabase.rpc(args.name,args.data).then(({data,error:loadError})=>{
   if(!live)return
   if(loadError)setError('Falha ao abrir a conversa: '+loadError.message)
   else{
    const record=data as Conversation
    setConversation(record)
    setError('')
    onUpdate?.()
   }
  })
  return()=>{live=false}
 // onUpdate omitted to avoid unnecessary reads when the parent updates the badge
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[user?.id,admin,recipientId,threadId,tick])

 useEffect(()=>{
  if(!user)return
  const interval=window.setInterval(()=>setTick(x=>x+1),30000)
  return()=>window.clearInterval(interval)
 },[user?.id])

 const enableBrowserAlerts=async()=>{
  if(typeof Notification==='undefined'){setNotice('Este navegador não oferece avisos de notificação.');return}
  try{
   const permission=await Notification.requestPermission()
   setBrowserAlerts(permission)
   setNotice(permission==='granted'?'Avisos do navegador ativados enquanto o Cãonect estiver aberto.':'Você poderá acompanhar mensagens pelo indicador do site.')
  }catch{setNotice('Não foi possível ativar os avisos neste navegador.')}
 }
 const choose=(item:Thread)=>{
  setRecipientId(item.recipient_id);setThreadId(item.id)
  setNotice('');setError('');setDraft('')
 }
 const send=async(event:FormEvent)=>{
  event.preventDefault()
  const body=draft.trim()
  if(!supabase||!user||!recipientId||body.length<2||body.length>2000||busy||conversation?.status==='closed')return
  setBusy(true);setNotice('');setError('')
  const {data,error:sendError}=await supabase.rpc('caonect_support_send',{
   p_recipient:admin?recipientId:null,p_body:body
  })
  if(sendError)setError('Mensagem não enviada: '+sendError.message)
  else{
   setDraft('');setNotice('Mensagem enviada pelo Cãonect.')
   if(data)setThreadId(data as string)
   refresh();onUpdate?.()
  }
  setBusy(false)
 }
 const newThread=async()=>{
  if(!supabase||!recipientId||busy)return
  setBusy(true);setError('');setNotice('')
  const {data,error:startError}=await supabase.rpc('caonect_support_start',{
   p_recipient:admin?recipientId:null
  })
  setBusy(false)
  if(startError){setError(startError.message);return}
  setThreadId(data as string);setDraft('')
  setNotice('Novo atendimento iniciado. O histórico anterior foi preservado.')
  refresh();onUpdate?.()
 }
 const closeThread=async()=>{
  if(!supabase||!admin||!conversation?.thread_id||conversation.status!=='open'||busy)return
  if(!window.confirm('Encerrar este atendimento? O histórico continuará disponível e será possível abrir outro chat depois.'))return
  setBusy(true);setError('');setNotice('')
  const {error:closeError}=await supabase.rpc('caonect_support_close',{
   p_thread_id:conversation.thread_id
  })
  setBusy(false)
  if(closeError){setError('Não foi possível encerrar: '+closeError.message);return}
  setNotice('Atendimento concluído e arquivado. Você pode iniciar outro quando necessário.')
  refresh();onUpdate?.()
 }
 if(!user)return <section className="ca-support ca-support-login"><LockKeyhole size={32}/><h2>Mensagens oficiais</h2><p>Entre na sua conta para conversar com a equipe Cãonect.</p>{onLogin&&<button className="primary" onClick={onLogin}>Entrar na minha conta</button>}</section>

 const isClosed=conversation?.status==='closed'
 return <section className={'ca-support'+(admin?' ca-support-admin':'')}>
  <div className="ca-support-heading">
   <div><span className="kicker"><ShieldCheck size={16}/> CANAL OFICIAL DO CÃONECT</span><h2>{admin?'Central de relacionamento':'Mensagens da equipe'}</h2><p>{admin?'Converse com usuários cadastrados e acompanhe atendimentos concluídos.':'Receba respostas da equipe, acompanhe seu histórico e inicie um novo atendimento quando precisar.'}</p></div>
   <div className="ca-support-heading-actions">
    {!admin&&browserAlerts==='default'&&<button className="secondary" type="button" onClick={()=>void enableBrowserAlerts()}>Ativar avisos</button>}
    <button className="secondary" type="button" onClick={refresh} aria-label="Atualizar mensagens"><RefreshCw size={16}/> Atualizar</button>
   </div>
  </div>
  {error&&<p className="ca-support-error" role="alert">{error}</p>}
  {notice&&<p className="ca-support-notice" role="status"><CheckCircle2 size={16}/>{notice}</p>}
  <div className={'ca-support-layout'+(!admin?' ca-support-single':'')}>
   {admin&&<aside className="ca-support-threads" aria-label="Histórico de atendimentos">
    <div className="ca-support-threads-title"><Users size={17}/> Conversas com usuários</div>
    {loading?<p>Carregando conversas…</p>:threads.length===0&&!recipientId?
     <p className="ca-support-empty-list">Nenhuma conversa ainda. Abra Usuários e clique em Contatar.</p>:
     <div className="ca-support-thread-list">
      {recipientId&&!threads.some(t=>t.recipient_id===recipientId)&&
       <div className="ca-support-started"><MessageCircle size={17}/> Novo contato selecionado</div>}
      {threads.map(t=><button type="button" key={t.id}
       onClick={()=>choose(t)} className={'ca-support-thread'+(threadId===t.id?' active':'')}>
       <span className="ca-support-thread-avatar">{t.status==='closed'?<Archive size={17}/>:<Users size={17}/>}</span>
       <span className="ca-support-thread-text">
        <strong>{t.display_name||'Usuário Cãonect'}</strong>
        <small>{t.role==='ngo'?'ONG':t.role==='protector'?'Protetor':'Adotante'} · {t.city||'Brasil'}</small>
        <small className="ca-support-preview">{t.preview||'Novo atendimento'}</small>
        <span className={'ca-support-status '+t.status}>{t.status==='closed'?'Concluído':'Em andamento'}</span>
       </span>
       {t.unread>0&&<span className="ca-support-unread">{t.unread>99?'99+':t.unread}</span>}
      </button>)}
     </div>}
   </aside>}
   <div className="ca-support-conversation">
    {!recipientId?<div className="ca-support-empty"><Inbox size={34}/><h3>Nenhuma conversa selecionada</h3><p>{admin?'Abra Usuários e selecione Contatar para iniciar.':'Entre na sua conta para conversar.'}</p></div>:
    <>
     <div className="ca-support-conversation-head">
      <span className="ca-support-avatar">{admin?<Users size={20}/>:<ShieldCheck size={20}/>}</span>
      <div className="ca-support-head-copy"><strong>{admin?conversation?.name||threads.find(t=>t.recipient_id===recipientId)?.display_name||'Novo contato':'Equipe Cãonect'}</strong>
       <small>{isClosed?'Atendimento concluído e arquivado':admin?'Conversa privada — suporte institucional':'Canal oficial e privado'}</small>
      </div>
      {admin&&conversation?.status==='open'&&conversation.thread_id&&
       <button type="button" className="ca-support-close-action" disabled={busy} onClick={()=>void closeThread()}><Archive size={15}/> Encerrar</button>}
     </div>
     {!admin&&threads.some(t=>t.status==='closed')&&<nav className="ca-support-user-history" aria-label="Histórico de atendimentos">
      {threads.map((t,i)=><button key={t.id} type="button" onClick={()=>choose(t)}
       className={threadId===t.id?'active':''}>
       {t.status==='closed'?'Concluído':'Atual'} · {i+1}
      </button>)}
     </nav>}
     <div className="ca-support-messages" role="log" aria-label="Mensagens do atendimento">
      {!conversation?<p className="ca-support-loading">Carregando mensagens…</p>:
       conversation.messages.length===0?<div className="ca-support-empty-chat"><MessageCircle size={28}/>
        <strong>{admin?'Inicie o primeiro contato':'Converse com a equipe Cãonect'}</strong>
        <p>{admin?'Diga como a equipe pode ajudar.':'Sua mensagem será entregue à administração pelo próprio aplicativo.'}</p>
       </div>:
       conversation.messages.map(m=>{
        const own=admin?m.sender_kind==='admin':m.sender_kind==='user'
        return <article className={'ca-support-bubble'+(own?' own':'')} key={m.id}>
         <span className="ca-support-message-author">{m.sender_kind==='admin'?'Equipe Cãonect':'Usuário'}</span>
         <p>{m.body}</p>
         <small>{when(m.created_at)}{own&&m.read_at?' · Lida':''}</small>
        </article>
       })}
     </div>
     {isClosed?<div className="ca-support-closed">
      <div><CheckCircle2 size={19}/><span><strong>Atendimento concluído</strong><small>{conversation?.closed_at?'Encerrado em '+when(conversation.closed_at):'Histórico arquivado'} · As mensagens permanecem disponíveis para consulta.</small></span></div>
      <button type="button" className="primary" disabled={busy} onClick={()=>void newThread()}><Plus size={16}/> Iniciar novo atendimento</button>
     </div>:
     <form className="ca-support-composer" onSubmit={send}>
      <label htmlFor="ca-support-message">{admin?'Escrever mensagem institucional':'Responder à equipe Cãonect'}</label>
      <textarea id="ca-support-message" required minLength={2} maxLength={2000} rows={4}
       value={draft} onChange={e=>setDraft(e.target.value)}
       placeholder={admin?'Olá! Somos da equipe Cãonect e gostaríamos de saber como está sua experiência.':'Escreva sua mensagem. Evite compartilhar documentos ou informações sensíveis.'}/>
      <div className="ca-support-composer-bottom">
       <small>{draft.length}/2000 caracteres · Mensagem visível somente nesta conversa</small>
       <button className="primary" type="submit" disabled={busy||draft.trim().length<2}>{busy?'Enviando…':'Enviar'} <Send size={16}/></button>
      </div>
     </form>}
    </>}
   </div>
  </div>
  <p className="ca-support-privacy"><ShieldCheck size={15}/> Este é um canal oficial do Cãonect. Nunca solicitamos senhas ou códigos. Os atendimentos concluídos permanecem arquivados no sistema.</p>
 </section>
}
