# Cãonect Parceiros — DIFF 018

Primeira etapa comercial **gratuita**, sem pagamentos, cupons ou comissões ainda.

## O que foi desenvolvido
- Nova aba pública **Parceiros** na navegação e chamada na página inicial; rota `?pagina=parceiros`.
- Diretório responsivo com categorias pet, pesquisa textual, filtros por Brasília/DF e Fernandópolis/SP e região/bairro.
- Perfil comercial com descrição, endereço comercial, WhatsApp, Instagram e site (apenas os campos que o administrador decidir publicar).
- Formulário público `Solicitar parceria` (nome do negócio, categoria, região, endereço comercial, responsável, e-mail, WhatsApp comercial, CNPJ opcional, site, Instagram e descrição).
- Uma solicitação **nunca** publica o estabelecimento automaticamente.
- Admin → **Parceiros**: resumo de pedidos, aprovação/recusa com justificativa, criação manual, edição e desativação de perfis.
- Imagem pública opcional por URL HTTPS informada pelo administrador. Sem upload de imagens nesta versão.

## Proteção de dados
- O banco mantém em tabelas separadas dados de solicitação e perfil publicado. E-mail, nome pessoal do representante e CNPJ **não** aparecem no diretório público.
- Tabelas com RLS habilitado e direitos diretos revogados de `anon` e `authenticated`.
- Todas as operações passam por funções RPC com campos pré-definidos; somente administradores autorizados por `caonect_admin_is_admin()` podem ver solicitações, aprovar e publicar.
- `caonect_partner_request` é público para permitir contato sem conta, exige consentimento sobre a finalidade de atendimento, inclui campo honeypot, limites por e-mail/24 h e limite global de solicitações. Esses mecanismos reduzem spam, mas **não** substituem CAPTCHA/rate limit por IP quando houver escala ou abuso.
- Antes de aprovar clínicas veterinárias, verifique informações profissionais/registro e restrições de publicidade. Não crie promoções médico-veterinárias inadequadas.
- Sem mensagens externas automáticas para solicitantes. O contato posterior é manual pelos canais comerciais informados, respeitando a finalidade do formulário.

## Instalação
1. Confirmar backup, acesso e projeto Supabase correto do Cãonect.
2. Aplicar a migração `supabase/diff-018-parceiros.sql` ao projeto Supabase `caonect`.
3. Validar tabelas `caonect_partner_requests` e `caonect_partners`, RLS, grants e executar as consultas RPC em ambiente controlado.
4. Esperar `npm run build` concluir com sucesso na PR.
5. Integrar à `main` e confirmar a publicação automática da Cloudflare Pages.
6. Acessar `?pagina=parceiros` e aba Admin → Parceiros.

## Limites conhecidos
- Aplicações e perfis limitados a 200 registros por lista no Admin; catálogo público até 150 por consulta.
- Não inclui agenda, avaliações, cupons, resgates, pagamentos, assinaturas, comissões ou banners patrocinados.
- Não afirmamos que estabelecimentos são certificados ou avaliados por critérios inexistentes.
- Se nenhum parceiro estiver aprovado, o catálogo informa que a rede está começando — não cria empresas fictícias.
- Para anti-spam avançado, considerar Turnstile e Edge Function em versão futura.

## APIs
- `caonect_partner_request(p_form jsonb)` — público, registra pedido pendente.
- `caonect_partners_public(p_city text,p_category text)` — público, lista apenas ativos, campos comerciais.
- `caonect_partners_admin()` — apenas admin, retorna pedidos e perfis.
- `caonect_partner_review(p_request_id uuid,p_approve boolean,p_note text)` — apenas admin, decide solicitação.
- `caonect_partner_save(p_id uuid,p_data jsonb)` — apenas admin, cria/atualiza parceiro.

## Roadmap
- DIFF 019: Clube Cãonect, cupons, validação de resgates e relatórios de uso.
- DIFF 020: monetização/planos, destaque patrocinado com transparência e gestão de receitas.
