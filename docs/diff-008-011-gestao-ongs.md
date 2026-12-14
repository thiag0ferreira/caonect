# Cãonect Gestão — DIFFs 008 a 011

Implementação isolada do painel administrativo global. A versão inicial inclui:

- **008**: ONG com um gestor fundador, colaboradores com perfis de voluntário e consulta, convites por link associados a e-mails verificados, vínculos de animais e isolamento por organização no Supabase.
- **009**: painel de indicadores reais (6/12 meses), animais por status, solicitações, conclusão de adoções e tempo médio desde a publicação do anúncio.
- **010**: funil de solicitação, aprovação/conclusão com salvaguardas existentes, triagem, entrevistas, visitas e pós-adoção (7, 30, 90 dias).
- **011**: relatório de impacto em HTML, CSV e impressão/salvamento em PDF pelo navegador.

## Ordem de ativação

1. Confirme backup e acesso ao projeto Supabase **do Cãonect**, e execute SQL Editor (usuário postgres).
2. Certifique-se de que migrations anteriores **0021** e **0032** foram aplicadas. O banco de produção já deve conter tabelas `pets`, `adoption_requests`, `adoption_questionnaires`, `profiles`.
3. Execute **`supabase/diff-008-011-gestao-ongs.sql`** integralmente no Supabase do Cãonect.
4. Só depois publique o frontend (branch `main` com Cloudflare Pages). Se frontend aparecer antes do SQL, a aba Gestão avisa sobre a migração pendente.
5. Entre com uma conta cujo **perfil no banco** seja `ngo`, clique em **Gestão → Cadastrar minha ONG**. Os animais já registrados pela conta fundadora são vinculados automaticamente.
6. Em **Equipe**, informe e-mail e permissão, gere o convite e envie manualmente o link ao destinatário. O sistema **não envia e-mail automaticamente**. O link expira em 7 dias e exige e-mail verificado idêntico ao destinatário.
7. Voluntários podem vincular **seus próprios animais ainda sem instituição** pelo painel; o gestor vê os animais da instituição, não os de outras ONGs.

## Regras de segurança

- Perfil `ngo` não significa administrador global; os RPCs antigos de moderação permanecem exclusivos dos administradores configurados.
- Não há políticas SELECT abertas nas tabelas das ONGs. O acesso ao painel é via funções SECURITY DEFINER com `search_path` vazio, checando `auth.uid()`, organização e nível de acesso.
- Gestor: indicadores, equipe, convites e gestão; voluntário: indicadores, animais e adoções; consulta: apenas indicadores agregados e relatório agregado. Conversas, e-mails de interessados e questionários **não entram nos relatórios exportados**.
- Entrevistas, visitas e follow-ups são etapas internas; não alteram o estado oficial de adoção.
- Adoção só é concluída após aprovação com questionário e disponibilidade do animal. A transação recusa os demais pedidos do mesmo animal.
- O relatório distingue **concluídas pelo sistema** de **marcadas manualmente como adotadas**.
- Anotações internas não são exportadas nem expostas a contas de consulta.

## Limitações assumidas deste MVP

- Não há envio automático de e-mails, agendamento de lembretes, upload de comprovantes ou gestão financeira.
- Os quadros de animais e pedidos mostram até 200 registros recentes por instituição; para ONGs maiores será necessária paginação.
- O tempo médio mede **publicação → conclusão**, não resgate → adoção.
- PDF é gerado pelo recurso **Imprimir → Salvar como PDF** do navegador.
- Invites são vinculados à identidade autenticada. Ao criar um convite, compartilhe o link somente com o e-mail indicado.
- Alterações no banco exigem execução manual da migração. Um commit no GitHub, sozinho, não altera o Supabase.

## Disponibilização gradual

Recomendado ativar primeiro em uma ONG piloto e verificar permissões de gestor, voluntário e consulta usando contas separadas antes de convidar outras instituições.
