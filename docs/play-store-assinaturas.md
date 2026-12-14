# Aviário Pro na Google Play com assinaturas

Guia do que já está pronto no código e do que o dono do app precisa fazer no Google.

## Como funciona

- O app da Play Store é o próprio site empacotado como **TWA** (Trusted Web Activity). Toda atualização do site chega ao app sem enviar nova versão à loja.
- O app só abre com assinatura ativa. Sem ela, aparece a vitrine de planos.
- A cobrança é feita **pelo Google Play** (regra obrigatória da loja para assinaturas digitais). O servidor confere cada compra na API do Google e grava a assinatura da granja.
- **Uma assinatura vale para a granja inteira**: família e funcionários entram com o mesmo código, sem pagar a mais.
- Quem usa o app pelo navegador (computador) acessa normalmente depois de assinar pelo app Android, com o mesmo código da granja.
- Sem sinal no galpão, o app usa a última assinatura confirmada por até 7 dias.

## Planos e preços

Somente planos mensais, com renovação automática todo mês.

| Plano | Preço por mês | O que libera |
|---|---|---|
| **Essencial** | R$ 19,90 | 1 lote ativo, lançamento do dia offline, pesagem guiada, silo ao vivo (estoque, autonomia, pedido), checklist, manejo, sanidade, equipe |
| **Profissional** (mais escolhido) | R$ 39,90 | Tudo do Essencial + até 4 lotes, piloto automático e gêmeo 3D, alertas no celular, fases de ração, diagnóstico de conversão e peso, planejamento de abate, relatórios PDF, histórico e comparativo, custos e resultado |
| **Premium** | R$ 69,90 | Tudo do Profissional + lotes ilimitados, assistente IA (texto e voz), análise das aves por foto, bot do WhatsApp, integrações (OneDrive, AVI Smart), suporte prioritário |

Todos com **7 dias grátis** para novos assinantes. Os preços e benefícios ficam em `src/lib/planos.ts`; os preços cobrados de verdade são os cadastrados no Play Console (o app mostra os da loja quando aberto pelo Android).

A taxa do Google sobre assinaturas é de 15%.

## O que já está pronto no código

- Planos, benefícios e o que cada plano libera: `src/lib/planos.ts`.
- Tabela `assinaturas` com segurança por granja (a granja só lê a própria; só o servidor grava): `supabase/migrations/20261214120000_assinaturas.sql`.
- Compra dentro do app Android (Digital Goods API) e "Restaurar assinatura": `src/lib/play-billing.ts`.
- Conferência e confirmação da compra no Google Play: `src/lib/google-play.server.ts`, `src/lib/assinatura.functions.ts`.
- Atualização automática em renovação, cancelamento, carência e expiração: `src/routes/api/public/play-rtdn.ts`.
- Vitrine de planos, bloqueio por plano nas telas e cadeado no menu.
- Trava no servidor: assistente IA, voz, bot do WhatsApp, análise por foto, leitura de nota e OneDrive só funcionam com o plano certo, mesmo chamando o endereço direto.
- Configuração do app Android (Bubblewrap): `android/twa-manifest.json`.
- Verificação do domínio: `public/.well-known/assetlinks.json` (falta a impressão SHA-256).

## Passo a passo

### 1. Conta de desenvolvedor Google Play
1. Acesse play.google.com/console e crie a conta (taxa única de US$ 25).
2. **Conta pessoal** é mais rápida; **conta de organização** exige CNPJ e número D-U-N-S, mas não exige o teste fechado do passo 9.
3. Conclua a verificação de identidade.

### 2. Perfil de pagamentos (para receber)
1. Play Console → Configurações → **Perfil de pagamentos**.
2. Cadastre conta bancária e dados fiscais (CPF ou CNPJ). Sem isso não é possível vender assinaturas.

### 3. Criar o app
1. Play Console → **Criar app**: nome "Aviário Pro", idioma português (Brasil), **App**, **Pago ou sem custo: Sem custo** (a cobrança é pela assinatura dentro do app).
2. O pacote do app será `br.com.aviariopro.app` (definido no primeiro envio e não pode mudar depois). Se quiser outro, me avise antes.

### 4. Gerar o arquivo do app (.aab)
Opção A — eu gero: libere no ambiente desta sessão os hosts `dl.google.com` e `maven.google.com` e me peça. Eu gero o `.aab` e a chave de envio (keystore); você baixa e guarda a chave em local seguro.

Opção B — no seu computador (Windows/Mac/Linux com Node.js):
```bash
npm i -g @bubblewrap/cli
cd android
bubblewrap build        # na primeira vez ele baixa JDK e Android SDK e cria a chave de envio
```
Envie o `app-release-bundle.aab` gerado. **Guarde a chave `aviario-pro-upload.keystore` e a senha**: sem elas não dá para enviar atualizações (o Google consegue trocar a chave de envio, mas leva dias).

### 5. Assinatura do app e verificação do domínio
1. Play Console → seu app → **Testar e lançar → Configuração → Integridade do app** → Assinatura de apps do Google Play.
2. Copie o **SHA-256 do certificado da chave de assinatura do app**.
3. Me mande esse código (não é segredo). Eu coloco em `public/.well-known/assetlinks.json`. Sem isso o app abre com uma barra de endereço no topo.

### 6. Criar os 3 produtos de assinatura
Play Console → **Monetizar → Produtos → Assinaturas**. Crie exatamente estes IDs:

| ID do produto | Plano base | Período | Preço |
|---|---|---|---|
| `aviario_essencial_mensal` | `mensal` | 1 mês | R$ 19,90 |
| `aviario_profissional_mensal` | `mensal` | 1 mês | R$ 39,90 |
| `aviario_premium_mensal` | `mensal` | 1 mês | R$ 69,90 |

Em cada produto:
- **Um único plano base**, com renovação automática, marcado como **compatível com versões anteriores** (backward compatible). O app Android usa esse plano.
- Uma **oferta de teste gratuito de 7 dias** para novos clientes, também marcada como compatível com versões anteriores.
- **Período de carência**: 7 dias. **Suspensão de conta**: 30 dias.
- Ative o produto.

Para trocar de plano dentro da mesma assinatura (upgrade/downgrade), coloque os 3 produtos no mesmo **grupo de assinaturas**, se o console oferecer.

### 7. Conta de serviço (para o servidor conferir as compras)
1. Google Cloud Console → crie (ou use) um projeto → **APIs e serviços** → ative **Google Play Android Developer API**.
2. **IAM → Contas de serviço** → criar → **Chaves → Adicionar chave → JSON** (baixa um arquivo).
3. Play Console → **Usuários e permissões** → convide o e-mail da conta de serviço com as permissões **Ver dados financeiros** e **Gerenciar pedidos e assinaturas** para este app.
4. No Lovable Cloud (Configurações → Secrets / Variáveis do servidor), crie:
   - `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` = conteúdo inteiro do arquivo JSON
   - `GOOGLE_PLAY_PACKAGE_NAME` = `br.com.aviariopro.app`
   - `PLAY_RTDN_TOKEN` = uma senha longa aleatória (ex.: 40 letras e números)

**Nunca envie o arquivo JSON nem a chave do app pelo chat.** Coloque direto nos Secrets.

### 8. Notificações em tempo real (renovação, cancelamento)
1. Google Cloud → **Pub/Sub** → crie o tópico `play-assinaturas`.
2. No tópico → Permissões → adicione `google-play-developer-notifications@system.gserviceaccount.com` com o papel **Publicador do Pub/Sub**.
3. Crie uma **assinatura push** do tópico com o endpoint:
   `https://agrositiosp.lovable.app/api/public/play-rtdn?token=VALOR_DO_PLAY_RTDN_TOKEN`
4. Play Console → **Monetizar → Configuração da monetização** → Notificações em tempo real → informe o tópico e clique em **Enviar mensagem de teste**.

### 9. Banco de dados e acesso do dono
1. Aplique as migrações `supabase/migrations/20261214120000_assinaturas.sql` e `supabase/migrations/20261215090000_excluir_fazenda.sql` (no Lovable, peça para aplicar as migrações; ou rode no editor SQL do Supabase). A segunda habilita o botão **Excluir granja** em /excluir-conta, que apaga a granja na hora.
2. **Antes de publicar esta versão do site**, dê cortesia à sua granja e à granja de demonstração para os revisores do Google (troque os códigos):
```sql
insert into public.assinaturas (fazenda_id, plano, status, origem)
select id, 'premium', 'ativa', 'cortesia' from public.fazendas
where codigo_acesso in ('CODIGO_DA_SUA_GRANJA', 'DEMO-REVISAO')
on conflict (fazenda_id) do update set plano = excluded.plano, status = 'ativa', origem = 'cortesia', expira_em = null;
```
Granjas que já usam o app hoje (com lotes cadastrados) veem primeiro uma tela de aviso — "O Aviário Pro agora é por assinatura", dizendo que os dados continuam guardados, com 7 dias grátis e opção de baixar uma cópia — e depois a vitrine de planos. Se quiser dar um período de cortesia a elas (ex.: 30 dias), use o mesmo comando com `expira_em = now() + interval '30 days'`.

### 10. Ficha da loja e políticas
- **Descrição curta** (até 80 caracteres) e **descrição completa** (sugestões abaixo).
- **Ícone 512×512**: `public/icon-512.png`. **Imagem de destaque 1024×500** e **pelo menos 2 capturas de tela de celular**: posso gerar a partir do app.
- **Política de privacidade** (link obrigatório): `https://agrositiosp.lovable.app/privacidade`
- **Exclusão de conta e dados** (obrigatória para apps com cadastro): `https://agrositiosp.lovable.app/excluir-conta`. Dentro do app: menu → **Privacidade e dados**.
- **Acesso ao app** para revisão: informe o código da granja de demonstração (`DEMO-REVISAO`, com cortesia).
- **Segurança dos dados**: o app coleta nome do operador, dados da granja e fotos; envia dados ao provedor de IA nos recursos Premium; não vende dados.
- **Classificação de conteúdo**: questionário (app de negócios, sem conteúdo sensível). **Público-alvo**: 18+.

### 11. Teste fechado (contas pessoais novas)
Contas pessoais criadas depois de novembro de 2023 precisam de um **teste fechado com pelo menos 12 testadores por 14 dias seguidos** antes de liberar para produção. Convide vizinhos, técnicos e outros integrados pelo e-mail Google deles. Use **contas de teste de licença** (Play Console → Configurações → Teste de licença) para testar as compras sem cobrança.

### 12. Produção
Depois do teste fechado: **Produção → Criar versão** → envie o mesmo `.aab` → revisão do Google (alguns dias).

## Sugestões para atrair assinantes
- **7 dias grátis** em todos os planos (já configurado).
- Oferta de lançamento: no Play Console dá para criar uma oferta de **primeiro mês com preço promocional** (ex.: Profissional a R$ 19,90 no primeiro mês).
- **Códigos promocionais** do Play Console para técnicos e integradoras divulgarem.
- Mensagem central da loja: "uma assinatura para toda a equipe da granja" e "cerca de R$ 0,66 por dia".

### Descrição curta (sugestão)
Gestão do frango de corte: lote, silo ao vivo, pesagem e abate no celular.

### Descrição completa (sugestão)
O Aviário Pro é o app do granjeiro de frango de corte. Lance mortalidade, peso, temperatura, água e ração em segundos, até sem internet no galpão. Acompanhe o silo em tempo real e peça ração pelo WhatsApp. Faça a pesagem guiada com uniformidade e CV. No plano Profissional, o piloto automático monta o plano de ação do dia, o gêmeo 3D mostra o galpão, e o planejamento de abate encontra o melhor dia pela margem e pela densidade. No Premium, o assistente com inteligência artificial responde por texto e voz com os dados do seu lote.

Uma assinatura vale para toda a equipe da granja. 7 dias grátis para novos assinantes. Cancele quando quiser pelo Google Play.
