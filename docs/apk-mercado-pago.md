# Aviário Pro por APK com mensalidade no Mercado Pago

> Sem o Lovable: os segredos vão no GitHub e o banco é atualizado sozinho. Siga
> `docs/sair-do-lovable.md`; os passos de "Lovable" abaixo valem só para quem continua lá.

Sem Play Store: você manda o app para o pessoal instalar e cobra pelo Mercado Pago.
O app libera sozinho quando o pagamento é aprovado e corta sozinho quando vence.

## Como a cobrança funciona

| Situação               | O que acontece                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| Granja nova            | Sem teste grátis: escolhe o plano e paga (Pix/boleto por mês ou cartão com renovação).       |
| Pix ou boleto          | Paga 1 mês. Pix libera na hora; boleto quando compensa. Cada pagamento soma 30 dias.         |
| Cartão de crédito      | Assinatura mensal: o Mercado Pago cobra sozinho todo mês.                                    |
| Faltando 5 dias        | Aparece o aviso "Sua mensalidade vence em X dias · Pagar" no topo do app.                    |
| Venceu / não pagou     | O app corta: mostra a tela de planos. Funções pagas também são bloqueadas no servidor.       |
| Cartão recusado        | O Mercado Pago tenta de novo; se pausar a assinatura, o app corta após 3 dias de tolerância. |
| Cancelou o cartão      | Acesso continua até o fim do mês já pago.                                                    |
| Sem internet no galpão | Vale a última assinatura confirmada por até 7 dias.                                          |

Uma assinatura vale para todo mundo que usa o mesmo código da granja.

## Passo a passo

### 1. Banco de dados (no Lovable)

Peça ao Lovable para aplicar as migrações, nesta ordem:

1. `supabase/migrations/20261214120000_assinaturas.sql`
2. `supabase/migrations/20261215090000_excluir_fazenda.sql`
3. `supabase/migrations/20261216090000_mercado_pago.sql`

Depois dê cortesia para a sua granja (troque o código), senão você também cai na tela de planos:

```sql
insert into public.assinaturas (fazenda_id, plano, status, origem)
select id, 'premium', 'ativa', 'cortesia' from public.fazendas
where codigo_acesso in ('CODIGO_DA_SUA_GRANJA')
on conflict (fazenda_id) do update
set plano = excluded.plano, status = 'ativa', origem = 'cortesia', expira_em = null;
```

Para dar dias grátis a quem já usa (ex.: 30 dias para todas as granjas atuais):

```sql
insert into public.assinaturas (fazenda_id, plano, status, origem, expira_em)
select id, 'profissional', 'ativa', 'cortesia', now() + interval '30 days' from public.fazendas
on conflict (fazenda_id) do nothing;
```

### 2. Mercado Pago

1. Crie ou use sua conta em mercadopago.com.br (pode ser CPF ou CNPJ).
2. Entre em **mercadopago.com.br/developers → Suas integrações → Criar aplicação**
   (tipo: pagamentos online; produto: Checkout Pro e Assinaturas).
3. Em **Credenciais de produção**, copie o **Access Token** (começa com `APP_USR-`).
4. Em **Webhooks**, cadastre a URL de produção
   `https://agrositiosp.lovable.app/api/public/mercado-pago`
   e marque os eventos **Pagamentos** e **Planos e assinaturas**. Salve e copie a
   **assinatura secreta**.

### 3. Segredos no Lovable Cloud (nunca mande no chat)

Em Lovable → Cloud → Secrets:

- `MERCADO_PAGO_ACCESS_TOKEN` = o Access Token de produção
- `MERCADO_PAGO_WEBHOOK_SECRET` = a assinatura secreta do webhook
- `APP_URL` = `https://agrositiosp.lovable.app` (ou o seu domínio)

### 4. Teste

Assine o plano Essencial com Pix numa granja de teste e confira se libera. Depois, no SQL,
apague a linha da granja de teste em `assinaturas` se quiser repetir.

## O app (APK)

**Opção A — sem APK (mais simples):** mande o link `https://agrositiosp.lovable.app`. No
Chrome do Android a pessoa toca em **Instalar aplicativo** (botão na Central ou no menu ⋮ do
Chrome). Fica com ícone na tela, abre em tela cheia e atualiza sozinho.

**Opção B — arquivo APK:**

1. Abra **pwabuilder.com**, cole `https://agrositiosp.lovable.app` e toque em _Package for stores → Android_.
2. Escolha **Other Android** (APK assinado), nome do pacote `br.com.aviariopro.app`, e baixe o zip.
3. Guarde com cuidado o arquivo `signing.keystore` e a senha do zip (sem eles não dá para atualizar o app).
4. Me mande só o conteúdo do `assetlinks.json` do zip (é público, sem segredo). Eu coloco em
   `public/.well-known/assetlinks.json` para o app abrir sem a barra do navegador.
5. Envie o `.apk` pelo WhatsApp ou Drive. Na instalação o Android pede para permitir
   "instalar apps desconhecidos"; isso é normal fora da Play Store.

Como o APK só abre o site, as atualizações do app chegam sozinhas: não precisa mandar APK novo.

> Se um dia publicar na Play Store, o Google exige a cobrança do Google Play para assinaturas.
> O app já faz isso sozinho quando é instalado pela loja (ver `docs/play-store-assinaturas.md`).
