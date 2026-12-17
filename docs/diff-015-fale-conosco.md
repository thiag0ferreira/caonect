# DIFF 015 — Fale conosco

Nova página pública disponível pelo menu desktop, menu móvel e rodapé: `https://caonect.com.br/?pagina=contato`.

## Canais

- Instagram: [@caonect](https://www.instagram.com/caonect/)
- Destino de e-mail: **thiag0ferreira@hotmail.com**
- Formulário: nome, e-mail, assunto e mensagem (15 a 3000 caracteres). É apresentado aviso e checkbox de ciência do envio a terceiro.
- Link alternativo: `mailto:thiag0ferreira@hotmail.com`.

## Como funciona o e-mail

O envio do formulário usa a API gratuita FormSubmit: `https://formsubmit.co/ajax/thiag0ferreira@hotmail.com`.
O serviço recebe o formulário e encaminha a mensagem para o Hotmail, após confirmação **uma única vez** do endereço destinatário.

**ATIVAÇÃO OBRIGATÓRIA:** depois de o primeiro formulário ser enviado, abra a caixa `thiag0ferreira@hotmail.com` (incluindo spam), localize o e-mail de ativação do FormSubmit e clique no link de confirmação. Sem essa etapa, **não há garantia de encaminhamento ao seu Hotmail**. O serviço pode reter temporariamente os envios aguardando a confirmação. Não registrar que a mensagem chegou ao Hotmail sem confirmação.

O serviço publica documentação do processo: https://formsubmit.co/help

## Privacidade e segurança

- Os dados do formulário são transmitidos ao **FormSubmit, serviço externo**; não passam pelo banco Supabase do Cãonect.
- O formulário obtém ciência expressa, recomenda não enviar dados sensíveis e contém honeypot contra spam.
- O `_captcha` está desativado no modo AJAX para não interromper o envio; FormSubmit possui seus próprios filtros de abuso. Caso o volume de spam cresça, migrar para solução com verificação anti-bot e backend sob controle do Cãonect.
- Não há senha, API key ou token exposto no frontend.
- O e-mail do destinatário aparece no HTML e no endpoint; é intencional por solicitação do dono e pelo link público de e-mail.
- O FormSubmit é um terceiro: consulte a política de privacidade antes da operação definitiva, e avalie controles e retenção para o contexto LGPD.
- Usuários continuam podendo entrar em contato diretamente por `mailto:` mesmo antes da ativação.

## Publicação

Sem migrações do banco e sem alteração nos módulos de adoção. Validar TypeScript/build via GitHub Actions e publicar pela integração GitHub → Cloudflare Pages.
