# DIFF 012 — Minha Área 2.0

Reformulação do painel de usuário, preservando cadastro, autenticação, edição de pets e o painel gerencial separado de ONGs.

## O que muda

- Visão inicial personalizada por papel real registrado em `profiles.role` (adotante, protetor, ONG).
- Hero responsivo, edição de perfil e logout, quatro indicadores relevantes por tipo de perfil.
- Atividades recentes da própria conta: pedidos e conversas iniciados; protetores também visualizam seus anúncios cadastrados.
- Adotantes: favoritos recentes, solicitações de adoção, andamento e conclusões efetivas.
- Protetores: animais cadastrados/disponíveis, solicitações ativas, animais marcados como adotados e acesso ao formulário/lista de edição.
- ONGs: visão dos anúncios da conta e encaminhamento para `Gestão`, onde ficam dados institucionais e equipe.
- Próxima ação dinâmica para reduzir navegação desnecessária.
- Acesso rápido às áreas existentes: Explorar, Favoritos, Match, Adoções, Perdidos, Gestão e cadastro.
- Layout ajustado para celular e desktop, mantendo verde/creme/terrosos.

## Dados e permissões

O painel usa somente consultas autenticadas às tabelas `adoption_requests`, `pet_favorites` e `pets`, **sob as políticas RLS existentes**.
A própria conta filtra as solicitações pelo `adopter_id` ou `owner_id`. Os detalhes de pets obedecem a visibilidade de cada anúncio.
Não são exibidos conteúdos privados de mensagens, questionários ou informações de outras ONGs.
Os contadores de solicitações são totais reais (`count: exact`); atividades recentes mostram um subconjunto dos registros.

## Notas de precisão

- `Marcados adotados` é um status declarado pelo protetor, não uma conclusão confirmada.
- `Adoções concluídas` no painel do adotante exige solicitação com status `completed`.
- `Atividade recente` mostra a data de criação da solicitação ou publicação do pet; **não** afirma que o estado atual foi atualizado naquela data.
- Não há notificações de mensagens não lidas, agenda, buscas salvas ou recomendações novas neste DIFF. Esses módulos estão reservados para DIFFs 013 e 014.
- Nenhuma alteração de banco/migração é necessária para este DIFF.

## Publicação

Verificar CI (`npm run build`), integrar PR na `main` e conferir a publicação na Cloudflare Pages. O site deve continuar operante mesmo quando um usuário tiver zero favoritos ou solicitações.
