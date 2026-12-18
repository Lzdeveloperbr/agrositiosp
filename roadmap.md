# Roadmap

- [x] Modernizar a apresentação pública com prévia ilustrativa da central, hierarquia visual renovada e melhor adaptação ao celular.
- [x] Corrigir a jornada de assinatura: escolha explícita entre Pix/boleto avulso (30 dias) e cartão recorrente, validação do e-mail do titular e explicação clara de renovação/cancelamento.
- [x] Organizar atalhos de assinatura, backup e privacidade em um grupo de conta e configurações na navegação.

- [x] Assinaturas (Essencial, Profissional, Premium) com cobrança Google Play, vitrine, bloqueio por plano nas telas e no servidor, notificações RTDN e configuração do app Android (TWA). 10 testes novos.
- [x] Aviso para granjas que já usavam o app, mostrado uma vez antes da vitrine, e exclusão da granja na hora pelo app (/excluir-conta), com cópia dos dados antes.
- [x] Cobrança pelo Mercado Pago para o app por APK: teste grátis de 7 dias, Pix/boleto mensal, cartão recorrente, aviso de vencimento e corte automático (docs/apk-mercado-pago.md).
- [x] Sair do Lovable: Supabase próprio, Cloudflare Workers, Gemini e publicação automática pelo GitHub; botão "Trazer minha granja do app antigo" (docs/sair-do-lovable.md).
- [ ] Publicar na Play Store: conta de desenvolvedor, perfil de pagamentos, produtos, conta de serviço, Pub/Sub, SHA-256 no assetlinks, política de privacidade e teste fechado (ver docs/play-store-assinaturas.md). Bloqueado: depende das contas do dono no Google.

- [x] Assistente IA com plano do piloto automático, fases de ração, diagnóstico de conversão e dia de maior IEP; notificações de lote vindas do plano do dia (teste do contexto com nuvem simulada).
- [ ] Validar respostas do assistente com dados reais. Bloqueado: sem código de granja na sessão de teste.

- [x] Lançamentos sem sinal: fila no aparelho com envio automático e controle de conflito, indicador de conexão e pendências (4 testes novos, fluxo offline → online verificado no navegador).

- [x] Lançamento rápido do dia (baixas, peso e medições do galpão gravadas no app), alerta de queda de água, gravação duplicada na nuvem corrigida (6 testes novos, fluxo verificado no navegador).

- [x] Silo ao vivo: silo animado, saldo em tempo real, contagens para pedido e ruptura, pedido por WhatsApp, fases de ração com troca e sobra, diagnóstico de conversão e peso com custo da CA; cores dos gráficos corrigidas (5 testes novos, compilação OK).

- [x] Planejamento de abate: dia ótimo por margem/dia e IEP com limite de densidade, cronograma de jejum, caixas e caminhões, dimensionamento do galpão (4 testes, compilação OK).

- [x] Adicionar gêmeo digital 3D do galpão, índice do lote, IEP projetado e plano de ação automático na central (6 testes do motor, compilação OK, cena 3D verificada com dados de exemplo).
- [ ] Validar o piloto automático com dados reais da granja. Bloqueado: sem código de granja na sessão de teste.

- [ ] Padronizar Ross AP95, referência de peso e sexo em granja, manejo, silo e assistente.
- [ ] Gerar ficha semanal automática por lote com mortalidade, eliminados, percentuais, acumulados e PDF, usando a foto como referência sem inventar lançamentos.
- [ ] Melhorar manejo e validar cálculos, datas D0 e leitura das telas.

- [x] Corrigir esgotamento de memória na compilação com catálogo de formatação reduzido; compilação automática OK, 2 testes aprovados e entrada do app sem erros de execução.

- [x] Melhorar contexto e respostas do assistente avícola e corrigir regras das automações.
- [x] Adicionar conversa por voz com abertura, legendas e encerramento seguro.
- [x] Verificar regras das automações (3 testes), resposta real do serviço de IA, proteção da entrada e compilação.
- [ ] Validar conversa de texto com dados reais e troca de áudio por voz na granja. Bloqueado: não há código/sessão da granja disponível para teste; áudio e publicação não foram verificados.

- [x] Criar API segura para o bot Baileys consultar lotes e resumo operacional.
- [x] Permitir lançamento diário e correção do mesmo dia com validações.
- [ ] Configurar a chave privada compartilhada da integração. Bloqueado: o usuário fechou o campo seguro sem salvar.
- [ ] Entregar exemplo Node.js/Baileys e validar o fluxo autenticado completo. Exemplo e documentação prontos; a validação depende da chave compartilhada.
- [x] Ampliar API do bot com dados reais do lote, histórico e registros idempotentes, sem provedor de WhatsApp.
- [x] Revisar projeção de peso pelas pesagens e isolamento das pesagens do silo por lote; separar CA estimada de leitura real.
- [x] Recalibrar a previsão de peso dos próximos dias a cada pesagem real, mantendo a referência genética separada e consistente entre granja, manejo e silo.

- [x] Reconstruir o app exclusivamente para granja: nova marca, interface, navegação e remoção dos módulos alheios à avicultura.
- [ ] Validar lançamento de pesagem, leitura no lote, manejo e silo com dados reais. Bloqueado: acesso à granja indisponível na sessão de teste. Auditoria, correções, compilação e entrada pública verificadas.
- [ ] Confirmar a logo final. Bloqueado: escolha do usuário ainda pendente; conceito galo/desempenho aplicado provisoriamente.
