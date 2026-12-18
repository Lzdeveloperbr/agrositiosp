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
- **Assistente de IA:** consulta contextual dos dados e recursos adicionais conforme o plano.
- **Integrações:** bot WhatsApp, OneDrive e integrações compatíveis com o plano.
- **Experiência móvel:** aplicação web instalável (PWA), com suporte a rotinas offline selecionadas.

Os cálculos e projeções são ferramentas de apoio à decisão. Uma estimativa nunca deve ser apresentada como medição observada; decisões técnicas, sanitárias e nutricionais devem ser validadas pelo responsável da granja.

## Planos

Os planos e seus limites são definidos em uma única fonte: `src/lib/planos.ts`. A interface e as verificações de recursos usam essa definição.

| Plano | Preço mensal atual no código | Limite de lotes ativos | Perfil |
|---|---:|---:|---|
| Essencial | R$ 19,90 | 1 | Rotina e registros essenciais |
| Profissional | R$ 39,90 | 4 | Análises, relatórios, piloto automático e planejamento |
| Premium | R$ 69,90 | Ilimitado | IA, WhatsApp e integrações |

Uma assinatura é vinculada à granja e compartilhada com sua equipe. Confira sempre `src/lib/planos.ts` antes de comunicar preços, limites ou recursos comercialmente.

### Modalidades de pagamento

- **Pix via WhatsApp:** o cliente escolhe o plano e inicia uma conversa privada com o responsável.
- A chave Pix é enviada somente em particular; não fica exposta no site.
- O cliente envia o comprovante e o responsável confere o crédito antes de liberar o acesso.
- Cada pagamento confirmado cobre 30 dias; não há renovação automática por Pix.
- **Sem liberação automática por comprovante:** o envio de uma imagem ou mensagem não confirma o recebimento bancário.
- Não anuncie cartão ou boleto como disponíveis enquanto esses meios não estiverem efetivamente habilitados e testados.

## Cobrança e controle de acesso

- **Pix:** conferência do crédito e liberação do período de 30 dias são manuais.
- **Google Play:** há suporte de verificação server-side para assinaturas Play existentes; a publicação na loja depende das configurações externas descritas em `docs/play-store-assinaturas.md`.
- **Autorização:** o acesso é conferido no servidor. Não confie em estado de plano enviado pelo navegador.
- **Offline:** o dispositivo mantém o último estado de assinatura confirmado por até 7 dias, conforme as regras do produto.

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
- Recursos pagos devem verificar o plano no servidor, não apenas esconder botões na interface.
- O bot usa segredo compartilhado de servidor, código da granja e cliente sujeito ao RLS.
- A fila offline armazena apenas lançamentos ainda não enviados; os dados da granja não devem ser tratados como cache público.
- Exclusão de granja utiliza a rotina protegida do banco e não cancela automaticamente cobranças externas.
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
- [Cobrança Mercado Pago](docs/apk-mercado-pago.md)
- [Configuração Google Play](docs/play-store-assinaturas.md)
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
