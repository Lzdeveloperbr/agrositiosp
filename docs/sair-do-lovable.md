# Aviário Pro sem o Lovable (tudo grátis)

O app passa a rodar em serviços com plano grátis, sem gastar crédito do Lovable:

| Parte                   | Serviço            | Plano grátis                   |
| ----------------------- | ------------------ | ------------------------------ |
| Banco de dados e fotos  | Supabase           | 500 MB de banco, 1 GB de fotos |
| Hospedagem do app       | Cloudflare Workers | 100 mil acessos por dia        |
| Inteligência artificial | Google Gemini      | cota grátis diária             |
| Publicação automática   | GitHub Actions     | grátis                         |
| Pagamentos              | Mercado Pago       | taxa só por venda              |

Depois de configurado, **cada mudança no `main` do GitHub publica o app sozinha** e aplica
as mudanças no banco (workflow `.github/workflows/deploy.yml`).

> Nunca mande chaves no chat. Todas vão só em **GitHub → Settings → Secrets and variables →
> Actions → New repository secret**.

## 1. Supabase (banco de dados)

1. Entre em **supabase.com** → _Start your project_ → entre com o GitHub.
2. _New project_: nome `aviario-pro`, crie uma **senha do banco** (guarde) e região
   **South America (São Paulo)**.
3. Quando terminar de criar, abra **Project Settings → API** (ou _Data API_ / _API Keys_) e
   pegue:
   - **Project URL** (ex.: `https://abcd1234.supabase.co`)
   - chave **anon / publishable**
   - chave **service_role / secret** (esta é secreta)
4. Clique na sua foto (canto) → **Account → Access Tokens** → _Generate new token_.

Secrets no GitHub:

| Nome                        | Valor                                                             |
| --------------------------- | ----------------------------------------------------------------- |
| `SUPABASE_URL`              | Project URL (opcional: o endereço do projeto já está no workflow) |
| `SUPABASE_PUBLISHABLE_KEY`  | chave anon / publishable                                          |
| `SUPABASE_SERVICE_ROLE_KEY` | chave service_role / secret                                       |
| `SUPABASE_DB_PASSWORD`      | senha do banco do passo 2                                         |
| `SUPABASE_ACCESS_TOKEN`     | token do passo 4                                                  |

## 2. Cloudflare (hospedagem)

1. Crie a conta em **dash.cloudflare.com** (grátis).
2. Menu **Workers & Pages**: na primeira vez ele pede para escolher um subdomínio
   (ex.: `alangranja`) — o app vai ficar em `https://aviario-pro.SEU-SUBDOMINIO.workers.dev`.
3. Copie o **Account ID** (aparece na lateral da página Workers & Pages ou na página inicial
   da conta).
4. **My Profile → API Tokens → Create Token** → modelo **Edit Cloudflare Workers** →
   _Continue_ → _Create Token_. Copie o token.

| Nome                   | Valor            |
| ---------------------- | ---------------- |
| `CLOUDFLARE_API_TOKEN` | token do passo 4 |

O Account ID já está no arquivo de publicação. O `APP_URL`
(`https://aviario-pro.SEU-SUBDOMINIO.workers.dev`) é opcional: sem ele, o app usa o próprio
endereço em que está aberto.

## 3. Google Gemini (IA do app)

1. Entre em **aistudio.google.com** com sua conta Google → **Get API key** → _Create API key_.

| Nome             | Valor          |
| ---------------- | -------------- |
| `GEMINI_API_KEY` | a chave criada |

## 4. Mercado Pago

| Nome                          | Valor                                    |
| ----------------------------- | ---------------------------------------- |
| `MERCADO_PAGO_ACCESS_TOKEN`   | Access Token de produção (`APP_USR-...`) |
| `MERCADO_PAGO_WEBHOOK_SECRET` | assinatura secreta do webhook            |

No painel do Mercado Pago, em **Webhooks**, troque a URL de produção para
`https://aviario-pro.SEU-SUBDOMINIO.workers.dev/api/public/mercado-pago`.

## 5. Publicar

1. Mescle o PR no `main` (ou, em **Actions → Publicar app → Run workflow**, rode na mão).
2. Acompanhe em **Actions**. Quando ficar verde, o app está no ar em
   `https://aviario-pro.SEU-SUBDOMINIO.workers.dev`.
   Sem os secrets, o workflow só avisa o que falta e não publica nada.

## 6. Trazer sua granja do app antigo

1. Abra o app novo, digite **seu nome** e o **código da granja** de sempre.
2. Toque em **Trazer minha granja do app antigo**. Tudo vem com o mesmo código: lotes,
   lançamentos, silo, ração, tarefas, financeiro etc. Quem da equipe entrar com o código já vê
   tudo.
3. As fotos continuam abrindo enquanto o armazenamento do app antigo existir.
4. Se o app antigo sair do ar, use um arquivo de cópia (Backup → Baixar cópia) e o botão
   **Importar arquivo de cópia**.

A assinatura não vem junto (ela só vale com pagamento confirmado). Para você não pagar,
dê cortesia à sua granja no Supabase → **SQL Editor**:

```sql
insert into public.assinaturas (fazenda_id, plano, status, origem)
select id, 'premium', 'ativa', 'cortesia' from public.fazendas
where codigo_acesso in ('CODIGO_DA_SUA_GRANJA')
on conflict (fazenda_id) do update
set plano = excluded.plano, status = 'ativa', origem = 'cortesia', expira_em = null;
```

## Domínio próprio (opcional)

1. Compre o domínio no **registro.br** (ex.: `aviariopro.com.br`, cerca de R$ 40 por ano).
2. No Cloudflare: **Adicionar → Conectar um domínio** (plano Free). Ele mostra dois
   **servidores DNS** (nameservers).
3. No registro.br: domínio → **DNS → Alterar servidores DNS** → cole os dois do Cloudflare.
   A troca leva de minutos a algumas horas.
4. Quando o Cloudflare mostrar o domínio como **Ativo**: **Workers & Pages → aviario-pro →
   Configurações → Domínios e rotas → Adicionar → Domínio personalizado** → `aviariopro.com.br`
   (repita para `www.aviariopro.com.br` se quiser).
5. Mercado Pago → Webhooks → troque a URL para `https://SEU-DOMINIO/api/public/mercado-pago`.
6. Opcional: GitHub → Settings → Secrets and variables → Actions → aba **Variables** →
   `VITE_SITE_URL` = `https://SEU-DOMINIO` e rode **Publicar app** de novo (usado nos dados
   para o Google). O sitemap e o robots.txt já usam o endereço em que o site foi aberto.

A página de apresentação fica em `/conheca` (e na raiz para quem ainda não entrou numa granja):
é esse o link para divulgar.

## 7. Celular (APK) e bot

- Gere o APK em **pwabuilder.com** com o endereço novo do app. Veja `docs/apk-mercado-pago.md`.
- Bot do WhatsApp: troque o endereço da API para o novo e crie o secret `WHATSAPP_BOT_API_KEY`
  com a mesma chave usada no bot.
- Opcional: `GOOGLE_MAPS_API_KEY` (busca de endereço de fornecedores).

## O que fica de fora sem o Lovable

- **Conversa por voz** com o assistente (usa um serviço de voz do Lovable). O assistente por
  texto, as análises e o laudo por foto funcionam com o Gemini.
- **Integração com OneDrive** (usa o conector do Lovable).
