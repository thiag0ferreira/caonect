# DIFF 023 — Encerrar conversa, abrir novo atendimento e alertas

## Fluxo

- Admin → Mensagens: para um atendimento **Em andamento**, botão **Encerrar** (com confirmação). O registro passa para **Concluído**; histórico e autoria são preservados.
- Usuário e Admin: ao abrir o protocolo concluído, visualizam o histórico em modo leitura e o botão **Iniciar novo atendimento**. Um novo protocolo é criado sem apagar o anterior.
- Histórico: vários atendimentos podem pertencer à mesma conta; uma conta possui somente um atendimento aberto por vez. Administradores veem ambos na lista, com marcadores de status. Usuários podem alternar entre o atual e seus históricos encerrados.
- Notificações: ao entrar no Cãonect com mensagens não lidas, aparece um aviso; respostas novas recebidas enquanto o site está aberto provocam toast persistente até dispensar ou abrir.
- Contador de mensagens não lidas continua no menu Mensagens e no chat flutuante, com atualização periódica e ao voltar à aba.
- Opcional: botão **Ativar avisos**, que solicita permissão explícita do navegador. Se autorizada, uma notificação do navegador aparece quando a página está em segundo plano **e o site permanece aberto**.

## Restrições importantes
- Não é push em segundo plano para quando o navegador está fechado. Isso exigiria assinatura de push, service worker configurado e envio pelo backend em etapa separada.
- Nenhum e-mail/WhatsApp ou serviço pago foi adicionado.
- Somente o Admin encerra atendimentos; usuários podem iniciar novo protocolo após o encerramento.
- Não enviar mensagens automaticamente a usuários reais.
- A ação `caonect_support_send` impede escrever num protocolo encerrado. O recomeço exige chamada explícita a `caonect_support_start`.
- As mensagens antigas não são migradas ou apagadas: apenas os metadados das conversas recebem status e data de encerramento.
- Autorização ocorre no banco usando `auth.uid()` e `caonect_admin_is_admin()`; funções operam por RPC autenticada, com RLS habilitada nas tabelas.
- Sem acesso a conversas de terceiros ou divulgação de e-mails/telefones.

## SQL e ativação
1. Conferir snapshot/backup e projeto Supabase `caonect`.
2. Aplicar `supabase/diff-023-encerramento-alertas.sql` depois do DIFF 016.
3. Verificar que **thread antiga permanece aberta**, que a restrição de um atendimento aberto por usuário foi criada e que as funções não têm execução anônima.
4. Compilar `npm run build` no GitHub Actions e integrar o PR.
5. Confirmar a atualização pela Cloudflare; homologar com contas próprias/autorizadas, sem enviar mensagens a usuários reais desnecessariamente.

## Novas RPCs
- `caonect_support_close(p_thread_id uuid)` — Admin encerra.
- `caonect_support_start(p_recipient uuid default null)` — abre protocolo novo ou reutiliza o único aberto.
- `caonect_support_open_thread(p_thread_id uuid)` — abre histórico de protocolo próprio ou visível ao Admin.
- `caonect_support_notification_snapshot()` — retorna somente `unread` e `latest_id` autorizados.
- RPCs originais `caonect_support_send/list/open/unread_count` permanecem disponíveis, com comportamento atualizado para múltiplos atendimentos.
