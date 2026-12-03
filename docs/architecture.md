# Arquitetura do ConfereAI

O App Router entrega as rotas privadas com Server Components. Formulários interativos, tabelas com seleção, gráficos e câmera usam Client Components. Server Actions validam a entrada e usam a sessão Supabase SSR. O endpoint de exportação valida a sessão e devolve arquivos com cache desabilitado. Proxy atualiza cookies. O layout, os serviços de dados, as ações e o PostgreSQL verificam o acesso.

O cadastro oficial, o snapshot de inventário, o resultado de conferência e os bens fora da listagem têm registros próprios. As alterações que precisam de atomicidade são funções PostgreSQL. A consulta e os relatórios gerenciais usam os mesmos filtros patrimoniais no servidor.

Os nomes das tabelas, tipos e RPCs são gerados em TypeScript a partir das migrations efetivamente aplicadas em PostgreSQL embarcado. Use `pnpm db:types` após mudar o schema. Em instalação Supabase local, também é possível comparar com `supabase gen types typescript --local`.

A fase inicial exibe a primeira unidade administrativa ativa do usuário. A política de autorização e as chaves estrangeiras já permitem múltiplas unidades. Os papéis conferente e consulta estão reservados no schema para implementação posterior.
