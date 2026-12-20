# DIFF 016 — Central de Relacionamento Cãonect

## Escopo entregue

- Admin → **Usuários**: botão `Contatar pelo Cãonect` (não mostra e-mail/telefone do cadastro).
- Admin → **Mensagens**: conversas por usuário, histórico completo recente e contador de respostas não lidas.
- Usuário autenticado → **Mensagens**: caixa de entrada oficial da Equipe Cãonect, leitura e resposta.
- **Minha Área**: botão para mensagens oficiais.
- Barra de navegação: ícone/contador de mensagens não lidas (atualização ao abrir, ao focar e periodicamente, sem notificações push).
- Mensagens de até 2000 caracteres, limites de frequência para reduzir abuso.
- Não é feito contato automático com nenhuma pessoa já cadastrada.
- Nenhum e-mail, telefone ou mensagem pessoal anterior é exposto à equipe nesta nova função.

## Ativação e segurança

1. Confirmar backup e projeto Supabase **caonect**.
2. Aplicar `supabase/diff-016-central-relacionamento.sql` no projeto já configurado.
3. Confirmar as tabelas `caonect_support_threads`, `caonect_support_messages` com RLS habilitado e **sem acesso direto** pelos papéis `anon`/`authenticated`.
4. As quatro RPCs autenticadas usam `auth.uid()` e a verificação administrativa existente `caonect_admin_is_admin()`. A lista de conversas só revela conversas do próprio usuário ou dos admins legítimos.
5. Integrar o Pull Request, disponibilizar via Cloudflare Pages, conferir a página `?pagina=mensagens` em conta administrativa e conta de usuário distintas.
6. **Não enviar contato de teste a usuários reais** sem propósito: testes de fluxo devem ser realizados em contas próprias/autorizadas.

### RPCs

- `caonect_support_send(p_recipient uuid, p_body text)`: administradores indicam o usuário de destino; usuários comuns enviam apenas a própria conversa com o suporte (p_recipient NULL).
- `caonect_support_open(p_recipient uuid default NULL)`: abre conversa, marca como lidas mensagens recebidas.
- `caonect_support_list()`: lista conversas visíveis e contadores.
- `caonect_support_unread_count()`: número de mensagens recebidas não lidas.

As mensagens são armazenadas no Supabase, com autor, papel, data e sinalizador de leitura. Não podem ser apagadas ou alteradas diretamente pelo navegador.

### Privacidade e experiência

- O remetente é identificado como **Equipe Cãonect**. Não é uma mensagem enviada de número ou e-mail pessoal.
- O usuário pode responder sem informar telefone.
- O objetivo é atendimento, integração de protetores e ONGs e dúvidas operacionais. Não envie marketing em massa nem solicitações de dados sensíveis.
- Esta versão não inclui e-mails externos, push, mensagens em massa ou boas-vindas automáticas (DIFF 017).
- A política de privacidade e as preferências de comunicações não essenciais deverão ser revisadas antes de qualquer campanha automatizada.

## Limites do MVP

- Histórico carregado: últimas 200 mensagens por conversa.
- Lista de até 100 conversas recentes; futura paginação conforme crescimento.
- Checagem visual a cada 45 s e ao retornar ao app; não é push em segundo plano.
