# DIFF 021 — Chat flutuante do Cãonect

## Objetivo
Atendimento acessível de todas as páginas, em uma bolha fixa no canto inferior direito, inspirado no formato visual de chat usado em sites comerciais.

## Comportamento
- Botão circular verde com ícone de conversa e indicador das mensagens não lidas, conforme a contagem já existente no cabeçalho.
- Ao clicar abre/minimiza um painel compacto, sem mudar a página atual. Fecha também via Escape.
- Usuário autenticado (não-admin): o painel reutiliza **SupportCenter** e todas as suas RPCs existentes (`caonect_support_list/open/send`), com histórico, envio e retorno de mensagens. Não cria conversa paralela.
- Visitante não autenticado: convite para entrar/cadastrar, sem acesso a dados privados.
- Administrador: abre um acesso rápido para **Admin → Mensagens**, com contagem de pendências; evita tentar enviar mensagem institucional sem destinatário.
- No celular o botão aparece acima da barra fixa inferior e o painel respeita o espaço útil da tela.
- A janela fica atrás dos modais já existentes, para não bloquear visualização de fotos ou outras ações.
- Continua disponível em todas as rotas públicas e privadas, inclusive na área de parceiros.

## Segurança
- Nenhuma alteração de Supabase, RLS, permissões, segredo, webhook ou acesso a mensagens de terceiros.
- O atendimento é pelo próprio Cãonect, não pelo WhatsApp externo: o projeto não possui número comercial para abertura de chat externo.
- Contadores consultados através de RPC autenticada já existente. Visitantes não conseguem ler conversas.
- Não há mensagens ou notificações automáticas em massa.

## Verificação
- Executar `npm run build` na PR.
- Validar comportamentos em desktop, mobile, conta deslogada, usuário e administrador. Pressionar Escape e observar modais de pets e navegação inferior.
- Publicação via GitHub → Cloudflare, quando ativa. Integração ao GitHub não confirma por si só o deploy do domínio.
