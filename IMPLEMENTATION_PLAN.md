# ConfereAI

## Fases e aceite

| Fase | Entrega e arquivos | Verificação / dependência |
| --- | --- | --- |
| 0. Análise | Especificação revisada, guias do Next.js lidos, convenções em `AGENTS.md` e modelo documentado em `docs/`. | O XLSX institucional foi adicionado ao checkout e permanece ignorado pelo Git. |
| 1. Fundação | App Router em `src/app`, TypeScript strict, pnpm, Tailwind, componentes em `src/components`, layout responsivo e manifesto PWA. | Build passou. Playwright verificou login desktop e mobile. |
| 2. Banco e autenticação | Schema e políticas em `supabase/migrations`, Supabase SSR em `src/lib/supabase`, login, OAuth, autorização e tarefas de provisionamento. | Sete migrations aplicadas no PostgreSQL embarcado. RLS e isolamento exercitados. Login real e Google dependem do Supabase de homologação. |
| 3. Cadastros | Complexos, salas, servidores e administração de vínculos em `src/features/catalog`. | Seed inicial com 3 complexos e 11 salas. Seed privado executado duas vezes no banco embarcado, mantendo 34 servidores, 28 deles vinculados a salas. |
| 4. Importação e patrimônio | Importação SIAD, prévia e comparação, filtros, indicadores e consulta de bens em `src/features/imports` e `src/features/assets`. | CSV com ambos delimitadores, XLSX, zeros, moeda, duplicidade, idempotência e busca SQL exercitados. |
| 5. Conferência anual | Snapshots, transições, scanner ZXing, registro versionado, histórico e pendências em `src/features/inventory` e `src/features/barcode`. | PostgreSQL verificou snapshot, versões obsoletas, reavaliação, bloqueio e reabertura. Scanner físico e concorrência em dois dispositivos ficam para homologação. |
| 6. Bens fora da lista | Cadastro identificado e sem identificação, revisão e conciliação auditada em `src/features/unlisted`. | Validada unicidade dos identificados e preservação de registros sem número e dos conciliados. |
| 7. Exportações | Planilha oficial e relatórios XLSX, CSV e PDF em `src/features/exports` e `src/app/api/exportar`. | Testes com modelo sintético e teste de estrutura básica no XLSX institucional passaram. A validação das configurações no Excel continua na homologação. |
| 8. Organização | Painel, gráficos e atualização periódica, checklists, responsáveis, prazos e lembretes. | Implementação integrada ao PostgreSQL. Validar navegação e preenchimento com contas de homologação. |
| 9. Qualidade e produção | Testes em `tests/`, documentação de deploy, backup, OAuth e roteiro Android/iOS. | Build e TypeScript aprovados. Vitest com 20 testes aprovados. Playwright com 4 aprovados e 6 omitidos pela configuração de homologação ausente ou por cenário de escrita exclusivo para desktop. |

## Decisões técnicas

- O PostgreSQL controla o acesso à unidade e executa as mutações transacionais. Os dados oficiais SIAD, os dados atuais, o snapshot e o resultado da conferência têm ciclos independentes.
- A interface inicial utiliza a primeira unidade com vínculo administrativo ativo. Os papéis futuros já estão definidos no schema.
- A listagem de pendências e os totais filtrados são calculados no banco. O painel ativo se atualiza a cada 15 segundos enquanto visível.
- O template original é carregado no servidor a partir de `INVENTORY_TEMPLATE_PATH`. A PWA não registra service worker.
- Os dados reais dos servidores só existem no seed local ignorado pelo Git. As contas administrativas são provisionadas no Auth separadamente.

## Homologação

### Exportação formatada e leitura de números impressos

- A exportação aceita um modelo institucional anexado por download e oferece um XLSX formatado independente do arquivo da hospedagem.
- O scanner mantém os zeros à esquerda e envia somente dígitos. O modo de números impressos processa no navegador a região marcada e rejeita leituras de baixa confiança.
- A suíte local passou com 23 testes, incluindo o modelo institucional e a planilha gerada sem modelo. O mecanismo de OCR leu uma amostra sintética com zeros à esquerda. A validação com plaquetas físicas permanece pendente.
- O OCR agora prioriza a linha inferior da plaqueta inteira e pode confirmar uma leitura com dois recortes concordantes. A captura enviada na conversa foi reproduzida em vídeo e retornou os dígitos esperados.
- A leitura pausa a prévia e usa uma única captura da faixa. Se o OCR falhar, tenta o código de barras no mesmo quadro e volta à imagem ao vivo se nenhum resultado for encontrado. O teste em Chromium confirmou a pausa e a leitura da imagem anexada mesmo após alterar a fonte de vídeo.
- O leitor foi substituído pelo código fornecido, com suporte a rotações, seleção de candidatos e reutilização do worker. Dois recortes concordantes são usados para plaquetas com sete dígitos, hífen e dígito final. O pipeline atualizado retornou `18170030` na captura de referência, com o fallback de código de barras desabilitado durante o teste.

- Aplicar as migrations no projeto Supabase de homologação, executar o seed privado e provisionar três administradores.
- Configurar OAuth e executar os testes Playwright com contas autorizadas e sem vínculo. O cenário de escrita requer um projeto descartável e `E2E_WRITE_ENABLED=1`.
- Instalar o template XLSX original em armazenamento privado e comparar a exportação com o arquivo no Excel institucional.
- Executar o roteiro com etiquetas físicas em Android e iOS. Validar salvamentos concorrentes, a experiência mobile autenticada e a restauração antes da implantação.
