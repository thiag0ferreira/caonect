import {useCallback,useEffect,useState,type FormEvent} from 'react'
import type {User} from '@supabase/supabase-js'
import {ArrowRight,CheckCircle2,Inbox,LockKeyhole,MessageCircle,RefreshCw,Send,ShieldCheck,Users} from 'lucide-react'
import {supabase} from './supabase'
import './supportCenter.css'

type Thread={
 id:string;recipient_id:string;display_name:string;role:string;
 city:string;district:string;preview:string|null;last_sender:'admin'|'user'|null;
 updated_at:string;unread:number
}
type Message={id:number;sender_kind:'admin'|'user';body:string;created_at:string;read_at:string|null}
type Conversation={recipient_id:string;name:string;messages:Message[]}
type Props={
 user:User|null;admin?:boolean;targetId?:string|null;
 onLogin?:()=>void;onUpdate?:()=>void
}
const when=(raw:string)=>new Date(raw).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).replace('.','')

export default function SupportCenter({user,admin=false,targetId=null,onLogin,onUpdate}:Props){
 const [threads,setThreads]=useState<Thread[]>([])
 const [active,setActive]=useState<string|null>(admin?targetId:user?.id||null)
 const [conversation,setConversation]=useState<Conversation|null>(null)
 const [draft,setDraft]=useState('')
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [tick,setTick]=useState(0)
 const refresh=useCallback(()=>setTick(n=>n+1),[])

 useEffect(()=>{
  if(admin&&targetId)setActive(targetId)
 },[admin,targetId])
 useEffect(()=>{
  if(!admin)setActive(user?.id||null)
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
    if(admin&&!targetId)setActive(v=>v||rows[0]?.recipient_id||null)
   }
   setLoading(false)
  }
  void load()
  return()=>{live=false}
 },[user?.id,admin,tick,targetId])
 useEffect(()=>{
  if(!user||!supabase||!active){setConversation(null);return}
  let live=true
  setConversation(null)
  supabase.rpc('caonect_support_open',{p_recipient:admin?active:null})
   .then(({data,error:loadError})=>{
    if(!live)return
    if(loadError)setError('Falha ao abrir a conversa: '+loadError.message)
    else{setConversation(data as Conversation);setError('');onUpdate?.()}
   })
  return()=>{live=false}
 // onUpdate is deliberately excluded to avoid replaying a read operation on parent rerenders
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[user?.id,admin,active,tick])

 useEffect(()=>{
  if(!user)return
  const interval=window.setInterval(()=>setTick(x=>x+1),45000)
  return()=>window.clearInterval(interval)
 },[user?.id])

 const send=async(event:FormEvent)=>{
  event.preventDefault()
  const body=draft.trim()
  if(!supabase||!user||!active||body.length<2||body.length>2000||busy)return
  setBusy(true);setNotice('');setError('')
  const {error:sendError}=await supabase.rpc('caonect_support_send',{
   p_recipient:admin?active:null,
   p_body:body
  })
  if(sendError)setError('Mensagem não enviada: '+sendError.message)
  else{
   setDraft('')
   setNotice('Mensagem enviada dentro do Cãonect.')
   refresh();onUpdate?.()
  }
  setBusy(false)
 }
 if(!user)return <section className="ca-support ca-support-login"><LockKeyhole size={32}/><h2>Mensagens oficiais</h2><p>Entre na sua conta para ler mensagens da equipe Cãonect ou enviar uma dúvida.</p>{onLogin&&<button className="primary" onClick={onLogin}>Entrar na minha conta</button>}</section>

 return <section className={'ca-support'+(admin?' ca-support-admin':'')}>
  <div className="ca-support-heading">
   <div><span className="kicker"><ShieldCheck size={16}/> CANAL OFICIAL DO CÃONECT</span><h2>{admin?'Central de relacionamento':'Mensagens da equipe'}</h2><p>{admin?'Converse com usuários cadastrados sem consultar e-mails ou telefones pessoais.':'Aqui você recebe mensagens oficiais e pode responder diretamente à equipe Cãonect.'}</p></div>
   <button className="secondary" type="button" onClick={refresh} aria-label="Atualizar mensagens"><RefreshCw size={16}/> Atualizar</button>
  </div>
  {error&&<p className="ca-support-error" role="alert">{error}</p>}
  {notice&&<p className="ca-support-notice" role="status"><CheckCircle2 size={16}/>{notice}</p>}
  <div className={'ca-support-layout'+(!admin?' ca-support-single':'')}>
   {admin&&<aside className="ca-support-threads" aria-label="Conversas da plataforma">
     <div className="ca-support-threads-title"><Users size={17}/> Conversas com usuários</div>
     {loading?<p>Carregando conversas…</p>:threads.length===0&&!active?<p className="ca-support-empty-list">Nenhuma conversa ainda. Abra a aba Usuários e clique em Contatar para iniciar.</p>:
     <div className="ca-support-thread-list">
      {active&&!threads.some(t=>t.recipient_id===active)&&<div className="ca-support-started"><MessageCircle size={17}/> Nova conversa selecionada</div>}
      {threads.map(t=><button type="button" key={t.id} onClick={()=>{setActive(t.recipient_id);setNotice('');setError('')}} className={'ca-support-thread'+(active===t.recipient_id?' active':'')}>
       <span className="ca-support-thread-avatar"><Users size={17}/></span>
       <span className="ca-support-thread-text"><strong>{t.display_name||'Usuário Cãonect'}</strong><small>{t.role==='ngo'?'ONG':t.role==='protector'?'Protetor':'Adotante'} · {t.city||'Brasil'}</small><small className="ca-support-preview">{t.preview||'Sem mensagens'}</small></span>
       {t.unread>0&&<span className="ca-support-unread">{t.unread>99?'99+':t.unread}</span>}
      </button>)}
     </div>}
    </aside>}
   <div className="ca-support-conversation">
    {!active?<div className="ca-support-empty"><Inbox size={34}/><h3>Nenhuma conversa selecionada</h3><p>{admin?'Selecione um usuário na aba Usuários e clique em Contatar.':'Use este canal para conversar com a equipe Cãonect.'}</p></div>:
     <>
      <div className="ca-support-conversation-head"><span className="ca-support-avatar">{admin?<Users size={20}/>:<ShieldCheck size={20}/>}</span><div><strong>{admin?conversation?.name||threads.find(t=>t.recipient_id===active)?.display_name||'Novo contato':'Equipe Cãonect'}</strong><small>{admin?'Conversa privada — suporte institucional':'Canal oficial e privado dentro do aplicativo'}</small></div></div>
      <div className="ca-support-messages" role="log" aria-label="Mensagens da conversa">
       {!conversation?<p className="ca-support-loading">Carregando mensagens…</p>:
        conversation.messages.length===0?<div className="ca-support-empty-chat"><MessageCircle size={28}/><strong>{admin?'Inicie o primeiro contato':'Converse com a equipe Cãonect'}</strong><p>{admin?'Diga por que está escrevendo e como a equipe pode ajudar.':'Sua mensagem será entregue à administração pelo próprio aplicativo.'}</p></div>:
        conversation.messages.map(m=>{
         const own=admin?m.sender_kind==='admin':m.sender_kind==='user'
         return <article className={'ca-support-bubble'+(own?' own':'')} key={m.id}>
           <span className="ca-support-message-author">{m.sender_kind==='admin'?'Equipe Cãonect':'Usuário'}</span>
           <p>{m.body}</p><small>{when(m.created_at)}{own&&m.read_at?' · Lida':''}</small>
          </article>
        })}
      </div>
      <form className="ca-support-composer" onSubmit={send}>
       <label htmlFor="ca-support-message">{admin?'Escrever mensagem institucional':'Responder à equipe Cãonect'}</label>
       <textarea id="ca-support-message" required minLength={2} maxLength={2000} rows={4} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={admin?'Olá! Somos da equipe Cãonect e gostaríamos de saber como está sua experiência com a plataforma.':'Escreva sua mensagem aqui. Evite compartilhar documentos ou informações sensíveis.'}/>
       <div className="ca-support-composer-bottom"><small>{draft.length}/2000 caracteres · Mensagem visível somente nesta conversa</small><button className="primary" type="submit" disabled={busy||draft.trim().length<2}>{busy?'Enviando…':'Enviar'} <Send size={16}/></button></div>
      </form>
     </>}
   </div>
  </div>
  <p className="ca-support-privacy"><ShieldCheck size={15}/> Este é um canal oficial do Cãonect. Não solicitamos senhas, códigos de autenticação ou pagamentos por mensagens. As conversas ficam registradas no sistema.</p>
 </section>
}
