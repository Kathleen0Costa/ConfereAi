# ConfereAI

Gestão patrimonial e conferência anual da 1ª Unidade Regional – Belo Horizonte do DER-MG. A aplicação usa Next.js, Supabase Auth e PostgreSQL com RLS. A interface está em português, com valores em BRL e datas em America/Sao_Paulo.

## Desenvolvimento

```sh
corepack pnpm install --frozen-lockfile
supabase start
supabase db reset
```

Copie `.env.example` para `.env.local`, preencha a URL e a chave publicável do Supabase iniciado e use `pnpm dev`. Crie as contas no Supabase Auth com cadastro público desativado e autorize os administradores conforme o procedimento de [provisionamento](docs/security.md#provisionamento). Se for utilizar Google, siga a [configuração OAuth](docs/deployment.md#oauth-google).

As migrations cadastram a unidade, três complexos e onze salas. O seed dos 34 servidores foi gerado como `supabase/seed.local.sql`, ignorado pelo Git. Aplique-o no banco privado pelo SQL Editor ou com `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.local.sql`. Em outro checkout, gere esse arquivo a partir da seção de servidores do documento original com `node scripts/create-private-seed.mjs <caminho-da-especificação>`.

A exportação oficial requer o XLSX original em armazenamento privado no servidor. Configure seu caminho em `INVENTORY_TEMPLATE_PATH`. Consulte [importação e exportações](docs/import-export.md).

## Verificação

```sh
pnpm test
pnpm lint
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Os testes de banco aplicam as migrations reais em PostgreSQL embarcado e usam papéis sintéticos de teste. Para os cenários com login, configure o Supabase de homologação e as variáveis `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_UNAUTHORIZED_EMAIL` e `E2E_UNAUTHORIZED_PASSWORD` apenas no ambiente de execução. Use o [roteiro mobile](docs/inventory-workflow.md#roteiro-manual-em-android-e-ios) para validar etiquetas físicas e permissões de câmera.

## Referência

- [Arquitetura](docs/architecture.md)
- [Banco de dados](docs/database.md)
- [Segurança e privacidade](docs/security.md)
- [Implantação e restauração](docs/deployment.md)
- [Fluxo do inventário](docs/inventory-workflow.md)
- [Plano e estado da implementação](IMPLEMENTATION_PLAN.md)

A adoção de infraestrutura externa e o tratamento de dados reais dependem de autorização institucional.
