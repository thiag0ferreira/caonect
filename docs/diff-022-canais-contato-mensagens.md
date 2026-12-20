# DIFF 022 — Canais oficiais na aba Mensagens

## Entrega
- Página **Mensagens** em duas colunas no desktop: chat oficial à esquerda e contatos à direita.
- Instagram **@caonect** com link externo `https://www.instagram.com/caonect/`.
- E-mail **thiag0ferreira@hotmail.com** com link `mailto:` e assunto de contato pré-preenchido.
- Card institucional com orientação de segurança (não solicitar senhas e códigos).
- Layout adaptativo: abaixo de 950 px os cartões passam para baixo da conversa; abaixo de 620 px ficam empilhados.
- Componentes `MessageContactChannels.tsx` e `messageContactChannels.css` usados apenas na página completa de Mensagens.
- **Chat flutuante, Admin, Supabase, autorizações e mensagens privadas não foram alterados.**

## Contatos que ainda não foram publicados
O arquivo `MessageContactChannels.tsx` inclui uma configuração centralizada para `facebookUrl`, `phoneDisplay`, `phoneHref` e `whatsappUrl`, inicialmente vazios. Esses canais só aparecem quando forem preenchidos com contatos **oficiais e confirmados**, evitando divulgar telefones pessoais ou URLs não verificadas.

## Verificação
Rodar `npm run build` no GitHub Actions. Validar desktop e celular na rota `/?pagina=mensagens`, tanto para usuário autenticado como visitante, inclusive o comportamento do chat flutuante e os links externos.

## Publicação
Integrar PR na branch `main` após build bem-sucedido. Conferir deploy no Cloudflare Pages (o merge por si só não confirma publicação no domínio).
