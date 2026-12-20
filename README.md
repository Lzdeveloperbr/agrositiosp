# Aviário Pro

**Gestão operacional para granjas de frango de corte.** O Aviário Pro reúne manejo diário, acompanhamento de lotes, pesagens, ração, silo, planejamento e indicadores em uma plataforma acessível pelo celular e computador.

> O repositório mantém o nome histórico `agrositiosp`, mas o produto atual é focado em avicultura de corte. A documentação abaixo descreve o produto e a arquitetura implementados, não apenas uma ideia de aplicativo.

## Produto

- **Central e lotes:** visão operacional da granja, cadastro e acompanhamento dos lotes.
- **Lançamento rápido:** mortalidade, peso e medições diárias, com fila local e sincronização quando a conexão retorna.
- **Pesagem e desempenho:** histórico, uniformidade, coeficiente de variação e projeções ancoradas nas pesagens reais.
- **Silo e ração:** estoque, autonomia, entregas, fases de ração e diagnóstico de consumo/conversão.
- **Piloto automático:** indicadores e plano de ação calculados a partir dos registros internos.
- **Planejamento de abate:** simulações de carregamento, densidade, jejum, caixas e caminhões.
- **Relatórios:** fichas, PDFs, comparativos, histórico e indicadores.
- **Gestão financeira do lote:** custos e resultado operacional.
- **Assistente de IA:** consulta contextual dos dados do lote, análise de aves por foto e leitura de notas de ração.
- **Integrações:** bot WhatsApp e OneDrive.
- **Experiência móvel:** aplicação web instalável (PWA), com suporte a rotinas offline selecionadas.

Os cálculos e projeções são ferramentas de apoio à decisão. Uma estimativa nunca deve ser apresentada como medição observada; decisões técnicas, sanitárias e nutricionais devem ser validadas pelo responsável da granja.

## Gratuito

O Aviário Pro é **gratuito para toda granja**: todos os recursos liberados, lotes ilimitados e a
equipe inteira no mesmo código, sem cartão, sem plano e sem cobrança. As funções do servidor
(IA, voz, leitura de nota, bot do WhatsApp, OneDrive) exigem apenas um código de granja válido,
conferido no servidor pela função `entrar_fazenda` (`src/lib/granja-acesso.server.ts`).

A tabela `assinaturas` e as migrações da época em que o app era pago continuam no banco (sem
apagar dados), mas não são mais lidas pelo app.

## Arquitetura

- **Frontend:** React 19, TypeScript, TanStack Start/Router, Tailwind CSS e componentes Radix/shadcn.
- **Backend:** funções server-side TanStack Start e serviços Node/Nitro.
- **Dados e autenticação:** Supabase, PostgreSQL e Row Level Security (RLS).
- **Hospedagem:** Cloudflare Workers.
- **IA:** Gemini via API compatível com OpenAI, com fallback configurado no serviço do projeto.
- **Relatórios:** geração de PDF e exportações.
- **Integração WhatsApp:** API pública protegida para o bot Baileys, que permanece executado separadamente.

### Segurança e dados

- Cada granja é isolada por identificador e políticas RLS.
- Funções do servidor conferem o código da granja no servidor, não apenas na interface.
- O bot usa segredo compartilhado de servidor, código da granja e cliente sujeito ao RLS.
- A fila offline armazena apenas lançamentos ainda não enviados; os dados da granja não devem ser tratados como cache público.
- Exclusão de granja utiliza a rotina protegida do banco e remove as fotos antes dos dados.
- Nunca publique tokens, chaves privadas, credenciais de serviço ou conteúdo de arquivos de ambiente.

## Desenvolvimento local

Requisitos: Node.js compatível com o projeto e npm.

```bash
git clone https://github.com/Lzdeveloperbr/agrositiosp.git
cd agrositiosp
npm install
npm run dev
```

Para validar antes de publicar:

```bash
npm run lint
npm run build
```

Configure as variáveis de ambiente no ambiente local e no provedor de hospedagem. **Não coloque segredos no código nem os envie ao GitHub.** Consulte os arquivos de configuração e os guias de implantação para os nomes e valores necessários.

## Documentação

- [Roadmap do produto](roadmap.md)
- [Roadmap de funcionalidades](docs/roadmap-120-funcionalidades.md)
- [Integração com bot WhatsApp](docs/integracao-bot-whatsapp.md)
- [Migração e hospedagem própria](docs/sair-do-lovable.md)

## Produto online

- Aplicação anterior (Lovable): https://agrositiosp.lovable.app
- Aplicação atual: publicada no Cloudflare Workers; o endereço público depende do subdomínio Workers configurado na conta Cloudflare.
- Repositório: https://github.com/Lzdeveloperbr/agrositiosp

## Princípios do produto

1. Dados registrados primeiro; projeções identificadas como estimativas.
2. Uma fonte de verdade para cálculos compartilhados entre telas.
3. Segurança e autorização aplicadas no servidor e no banco.
4. Uso simples no celular, inclusive em locais com conexão instável.
5. Nenhuma promessa de resultado produtivo ou financeiro garantido.
