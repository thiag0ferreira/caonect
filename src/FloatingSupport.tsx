import {useEffect,useRef,useState} from 'react'
import type {User} from '@supabase/supabase-js'
import {ArrowRight,Headset,LockKeyhole,MessageCircle,ShieldCheck,X} from 'lucide-react'
import SupportCenter from './SupportCenter'
import './floatingSupport.css'

type Props={
 user:User|null
 isAdmin:boolean
 unread:number
 onLogin:()=>void
 onAdmin:()=>void
 onUpdate:()=>void
}

/**
 * Atendimento flutuante em todas as rotas do Cãonect.
 * Usa a mesma conversa privada/RPCs da Central de Relacionamento;
 * não usa WhatsApp, e-mail externo nem armazena credenciais.
 */
export default function FloatingSupport({user,isAdmin,unread,onLogin,onAdmin,onUpdate}:Props){
 const [open,setOpen]=useState(false)
 const launcher=useRef<HTMLButtonElement>(null)
 const close=useRef<HTMLButtonElement>(null)

 useEffect(()=>{
  if(!open)return
  close.current?.focus()
  const escape=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){setOpen(false);launcher.current?.focus()}
  }
  window.addEventListener('keydown',escape)
  return()=>window.removeEventListener('keydown',escape)
 },[open])

 const go=(action:()=>void)=>{
  setOpen(false)
  action()
 }

 return <div className="ca-floating-support">
   {open&&<div className="ca-floating-panel" role="dialog" aria-modal="false" aria-label="Atendimento Cãonect" id="ca-floating-support-panel">
     <header className="ca-floating-header">
      <span className="ca-floating-avatar"><Headset size={21}/></span>
      <span className="ca-floating-header-copy"><strong>Equipe Cãonect</strong><small><ShieldCheck size={12}/> Canal oficial de atendimento</small></span>
      <button type="button" className="ca-floating-close" ref={close} onClick={()=>{setOpen(false);launcher.current?.focus()}} aria-label="Fechar atendimento" title="Fechar"><X size={20}/></button>
     </header>
     {!user?<div className="ca-floating-welcome">
       <LockKeyhole size={35}/>
       <h3>Vamos conversar?</h3>
       <p>Entre na sua conta para falar com a equipe e acompanhar as respostas pelo próprio Cãonect.</p>
       <button type="button" className="ca-floating-primary" onClick={()=>go(onLogin)}>Entrar ou criar conta <ArrowRight size={16}/></button>
      </div>:
      isAdmin?<div className="ca-floating-welcome">
       <MessageCircle size={35}/>
       <h3>Central de Relacionamento</h3>
       <p>Como administrador, você pode conversar com usuários e responder solicitações na área administrativa.</p>
       {unread>0&&<p className="ca-floating-admin-unread">{unread} mensagem(ns) aguardando resposta.</p>}
       <button type="button" className="ca-floating-primary" onClick={()=>go(onAdmin)}>Abrir painel administrativo <ArrowRight size={16}/></button>
      </div>:
      <div className="ca-floating-chat"><SupportCenter user={user} onUpdate={onUpdate}/></div>
     }
     <div className="ca-floating-footnote"><ShieldCheck size={13}/> Atendimento dentro do Cãonect. Não solicitamos senhas nem códigos.</div>
    </div>}
   <button
     type="button"
     ref={launcher}
     className={'ca-floating-launcher'+(open?' is-open':'')}
     aria-label={open?'Fechar chat com a Equipe Cãonect':unread>0?'Abrir atendimento Cãonect, '+unread+' mensagens não lidas':'Abrir chat com a Equipe Cãonect'}
     aria-controls="ca-floating-support-panel"
     aria-expanded={open}
     title={open?'Fechar chat':'Fale com a equipe Cãonect'}
     onClick={()=>setOpen(v=>!v)}>
     {open?<X size={26}/>:<MessageCircle size={30} strokeWidth={2.1}/>}
     {!open&&unread>0&&<span className="ca-floating-count" aria-hidden="true">{unread>99?'99+':unread}</span>}
   </button>
  </div>
}
