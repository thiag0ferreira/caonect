import {ExternalLink,HeartHandshake,Instagram,Mail,MessageCircle,ShieldCheck,Phone,Facebook} from 'lucide-react'
import './messageContactChannels.css'

/**
 * Contatos públicos do Cãonect.
 * Facebook, telefone e WhatsApp só aparecem quando houver canais
 * institucionais confirmados; não utilizar números pessoais.
 */
const CONTACTS={
 instagramHandle:'@caonect',
 instagramUrl:'https://www.instagram.com/caonect/',
 email:'thiag0ferreira@hotmail.com',
 facebookUrl:'',
 phoneDisplay:'',
 phoneHref:'',
 whatsappUrl:''
}

export default function MessageContactChannels(){
 const hasOptional=Boolean(CONTACTS.facebookUrl||CONTACTS.phoneHref||CONTACTS.whatsappUrl)
 return <aside className="ca-message-contacts" aria-label="Canais oficiais de contato do Cãonect">
  <div className="ca-message-contacts-title">
   <span className="kicker"><HeartHandshake size={16}/> CONTINUE PERTO DA GENTE</span>
   <h2>Fale com o Cãonect ♡</h2>
   <p>Além das mensagens aqui no site, você pode acompanhar nossas novidades e entrar em contato por outros canais.</p>
  </div>
  <article className="ca-message-contact-card ca-message-contact-instagram">
   <span className="ca-message-contact-icon"><Instagram size={25}/></span>
   <strong>Siga nosso Instagram</strong>
   <span className="ca-message-contact-handle">{CONTACTS.instagramHandle}</span>
   <p>Acompanhe histórias de adoção, novidades e compartilhe essa causa com mais pessoas.</p>
   <a href={CONTACTS.instagramUrl} className="ca-message-contact-link ca-message-contact-primary" target="_blank" rel="noopener noreferrer">
    Abrir Instagram <ExternalLink size={16}/>
   </a>
  </article>
  <article className="ca-message-contact-card">
   <span className="ca-message-contact-icon ca-message-contact-mail-icon"><Mail size={25}/></span>
   <strong>Prefere enviar um e-mail?</strong>
   <p>Envie sugestões, dúvidas sobre a plataforma ou propostas de parceria para nossa equipe.</p>
   <a className="ca-message-contact-email" href={'mailto:'+CONTACTS.email+'?subject='+encodeURIComponent('Contato pelo Cãonect')}>{CONTACTS.email}</a>
   <a className="ca-message-contact-link ca-message-contact-secondary" href={'mailto:'+CONTACTS.email+'?subject='+encodeURIComponent('Contato pelo Cãonect')}>
    Escrever e-mail <Mail size={16}/>
   </a>
  </article>
  {hasOptional&&<article className="ca-message-contact-card">
   <strong>Outros canais oficiais</strong>
   <div className="ca-message-contact-other">
    {CONTACTS.facebookUrl&&<a href={CONTACTS.facebookUrl} target="_blank" rel="noopener noreferrer"><Facebook size={17}/> Facebook <ExternalLink size={14}/></a>}
    {CONTACTS.phoneHref&&<a href={CONTACTS.phoneHref}><Phone size={17}/> {CONTACTS.phoneDisplay||'Telefone'}</a>}
    {CONTACTS.whatsappUrl&&<a href={CONTACTS.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> WhatsApp <ExternalLink size={14}/></a>}
   </div>
  </article>}
  <p className="ca-message-contact-safety"><ShieldCheck size={16}/> Estes são os canais informados pelo Cãonect. Nunca solicitamos senha ou código de acesso por mensagens.</p>
 </aside>
}
