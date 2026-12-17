import {useState, type FormEvent} from 'react'
import {ArrowRight,CheckCircle2,ExternalLink,HeartHandshake,Instagram,Mail,MessageCircle,Send,ShieldCheck} from 'lucide-react'
import './contact.css'

const INSTAGRAM_URL='https://www.instagram.com/caonect/'
const CONTACT_EMAIL='thiag0ferreira@hotmail.com'
const CONTACT_ENDPOINT='https://formsubmit.co/ajax/'+CONTACT_EMAIL
const SUBJECTS=['Dúvida sobre adoção','ONGs e parcerias','Sugestão para o Cãonect','Problema no aplicativo','Outro assunto'] as const

export default function Contact(){
 const [name,setName]=useState('')
 const [email,setEmail]=useState('')
 const [subject,setSubject]=useState<string>(SUBJECTS[0])
 const [message,setMessage]=useState('')
 const [honey,setHoney]=useState('')
 const [consent,setConsent]=useState(false)
 const [sending,setSending]=useState(false)
 const [sent,setSent]=useState(false)
 const [error,setError]=useState('')

 const submit=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault()
  if(sending||sent)return
  setError('')
  if(!name.trim()||name.trim().length<2||!email.trim()||message.trim().length<15||!consent){
   setError('Preencha seu nome, e-mail e mensagem (mínimo de 15 caracteres) e aceite a condição de envio.')
   return
  }
  if(honey){setError('Não foi possível processar sua mensagem.');return}
  setSending(true)
  try{
   const payload=new URLSearchParams({
    name:name.trim(),email:email.trim(),assunto:subject,message:message.trim(),
    _subject:'[Cãonect] '+subject,_template:'table',_captcha:'false',
    _honey:'',_url:window.location.origin+'/?pagina=contato',
   })
   const response=await fetch(CONTACT_ENDPOINT,{
    method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},
    body:payload.toString()
   })
   const result=await response.json().catch(()=>null) as {success?:string|boolean;message?:string}|null
   if(!response.ok||!result||(result.success!==true&&result.success!=='true')){
    throw new Error('Não foi possível confirmar o envio pelo serviço de formulário.')
   }
   setSent(true)
  }catch{
   setError('Não conseguimos encaminhar sua mensagem agora. Tente novamente ou use o e-mail de contato abaixo.')
  }finally{setSending(false)}
 }

 return <section className="section page caonect-contact">
  <div className="contact-hero">
   <div>
    <span className="kicker"><HeartHandshake size={17}/> ESTAMOS AQUI PARA AJUDAR</span>
    <h1>Fale com a gente <span>♡</span></h1>
    <p>Tem alguma dúvida, sugestão ou quer fazer parte dessa corrente do bem? Vamos conversar. Cada conexão importa para o Cãonect.</p>
   </div>
   <div className="contact-hero-mark" aria-hidden="true"><MessageCircle size={56}/><span>Cãonect ♡</span></div>
  </div>
  <div className="contact-layout">
   <div className="contact-primary">
    <div className="contact-form-heading">
     <span className="kicker">ENVIE SUA MENSAGEM</span>
     <h2>Como podemos ajudar?</h2>
     <p>Preencha o formulário e nossa equipe receberá seu contato por e-mail.</p>
    </div>
    {sent?<div className="contact-success" role="status">
      <CheckCircle2 size={36}/><h3>Mensagem encaminhada!</h3>
      <p>O serviço de formulário recebeu seu envio. Se este canal ainda não foi ativado, o responsável precisa confirmar o endereço de destino pelo e-mail enviado pelo serviço antes de receber as mensagens.</p>
      <button type="button" className="secondary" onClick={()=>{setSent(false);setName('');setEmail('');setSubject(SUBJECTS[0]);setMessage('');setConsent(false)}}>Enviar outra mensagem</button>
     </div>:
     <form onSubmit={submit} className="contact-form">
      <div className="contact-form-two">
       <label htmlFor="contact-name">Seu nome <span>*</span>
        <input id="contact-name" name="name" type="text" autoComplete="name" required minLength={2} maxLength={90} value={name} onChange={e=>setName(e.target.value)} placeholder="Como podemos chamar você?"/>
       </label>
       <label htmlFor="contact-email">Seu e-mail <span>*</span>
        <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={180} value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@exemplo.com"/>
       </label>
      </div>
      <label htmlFor="contact-subject">Assunto <span>*</span>
       <select id="contact-subject" name="assunto" required value={subject} onChange={e=>setSubject(e.target.value)}>
        {SUBJECTS.map(x=><option key={x}>{x}</option>)}
       </select>
      </label>
      <label htmlFor="contact-message">Sua mensagem <span>*</span>
       <textarea id="contact-message" name="message" required minLength={15} maxLength={3000} rows={6} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Conte como podemos ajudar. Evite informar CPF, endereço completo ou dados de saúde."/>
       <small className="contact-counter">{message.length}/3000 caracteres</small>
      </label>
      <label className="contact-honeypot" aria-hidden="true">Deixe este campo vazio<input type="text" name="_honey" tabIndex={-1} autoComplete="off" value={honey} onChange={e=>setHoney(e.target.value)}/></label>
      <label className="contact-consent"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>Concordo com o envio do meu nome, e-mail e mensagem à equipe do Cãonect por meio do serviço externo FormSubmit, exclusivamente para atendimento do contato. <strong>*</strong></span></label>
      <p className="contact-privacy"><ShieldCheck size={16}/> Não envie documentos ou informações sensíveis pelo formulário.</p>
      {error&&<p className="contact-error" role="alert">{error}</p>}
      <button type="submit" className="primary contact-submit" disabled={sending||!consent}>{sending?'Enviando mensagem...':'Enviar mensagem'} <Send size={17}/></button>
     </form>}
   </div>
   <aside className="contact-sidebar">
    <article className="contact-channel contact-channel-instagram">
     <div className="contact-channel-icon"><Instagram size={28}/></div>
     <span className="kicker">ACOMPANHE O CÃONECT</span>
     <h2>Estamos no Instagram!</h2>
     <p>Conheça histórias de adoção, acompanhe nossos amigos de quatro patas e compartilhe essa causa.</p>
     <strong>@caonect</strong>
     <a className="contact-channel-button" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Seguir no Instagram <ExternalLink size={17}/></a>
    </article>
    <article className="contact-channel">
     <div className="contact-channel-icon contact-channel-icon-mail"><Mail size={25}/></div>
     <h3>Prefere mandar um e-mail?</h3>
     <p>Você também pode entrar em contato diretamente pela sua caixa de e-mail.</p>
     <a href={'mailto:'+CONTACT_EMAIL} className="contact-email-link">{CONTACT_EMAIL}</a>
    </article>
    <p className="contact-side-note">O Cãonect é um espaço de conexão para adoção responsável. Para falar com o responsável por um animal, use a opção <strong>Conversar</strong> no anúncio do pet.</p>
   </aside>
  </div>
 </section>
}
