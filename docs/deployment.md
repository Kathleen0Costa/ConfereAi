# Implantação

A utilização de infraestrutura externa e o tratamento dos dados reais exigem autorização institucional. Use um ambiente Node.js com HTTPS para o App Router, as exportações e a câmera. Restrinja o acesso ao arquivo de template ao usuário do processo da aplicação.

1. Instale Node.js 24 e execute `corepack pnpm install --frozen-lockfile`.
2. Configure o Supabase e aplique as migrations versionadas com `supabase db push` no projeto de destino. Em desenvolvimento use `supabase start` e `supabase db reset` com Docker.
3. Defina as variáveis de `.env.example`. O template privado deve estar disponível no runtime Node, inclusive quando a aplicação usa imagem de contêiner. Não inclua arquivos reais na imagem ou em artefatos distribuídos.
4. Configure Auth, provisione as contas e teste o OAuth. Em seguida execute `pnpm test`, `pnpm lint`, `pnpm build` e `pnpm test:e2e` com as credenciais de homologação.
5. Em produção, garanta TLS, redirecionamento HTTP → HTTPS, HSTS no provedor e acesso administrativo separado. Valide restauração e a geração da planilha oficial no ambiente de destino antes de liberar o uso real.

## OAuth Google

O login com Google fica desativado por padrão. Após configurar o provedor, defina `AUTH_GOOGLE_ENABLED=true` no ambiente do servidor e reinicie a aplicação.

Cadastre no Google a URL de callback fornecida pelo provedor Google do Supabase, normalmente `https://<projeto>.supabase.co/auth/v1/callback`. Para o Supabase local, use a URL exibida na configuração local. Configure o client ID e o secret somente no Supabase. Defina a Site URL de produção e permita os retornos `http://localhost:3000/auth/callback` e `https://<domínio>/auth/callback` conforme o ambiente. O valor de `NEXT_PUBLIC_APP_URL` precisa corresponder ao host aberto no navegador. Use uma conta já provisionada, com identidade vinculada ao mesmo usuário Supabase.

## Backup e restauração

Defina a frequência e a retenção com a unidade. Use backups do Supabase compatíveis com o plano contratado e guarde dumps lógicos cifrados em armazenamento institucional aprovado. O acesso aos backups deve ser restrito a operadores. Inclua os objetos de Auth no plano de restauração, verifique a correspondência dos UUIDs dos usuários e mantenha cópia privada do template original.

Teste a restauração em ambiente isolado. Aplique as migrations consistentes com o backup, verifique contagens de bens e snapshots, valide o login de teste e confirme RLS entre unidades. Refaça uma exportação oficial. Registre data, versão das migrations, operador e resultado do teste.
