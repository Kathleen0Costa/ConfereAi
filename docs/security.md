# Segurança e privacidade

Use um projeto Supabase dedicado com cadastros públicos desabilitados. Preveja um ambiente de homologação com dados sintéticos e contas próprias de teste. As contas reais devem ser provisionadas por um operador com acesso ao Supabase.

A aplicação usa a chave publicável com a sessão do usuário e RLS. O seed privado, os arquivos SIAD e o template ficam fora do Git e de `public`. As exportações e os relatórios podem conter dados institucionais e devem seguir as regras de compartilhamento e retenção aprovadas pelo órgão.

O login usa os limites do Supabase Auth. Prévia/importação e downloads usam limites PostgreSQL individuais por minuto. O upload restringe extensões, formato, tamanho compactado e volume. O scanner processa os quadros no dispositivo. A PWA não registra service worker nem persiste dados patrimoniais em cache offline.

Para preparar MFA, configure o segundo fator no Supabase Auth e, antes de ativar a exigência institucional, aplique a verificação de nível de autenticação na autorização do servidor e nas políticas de acesso do banco.

## Provisionamento

1. No painel Authentication → Users, crie ou convide cada um dos três administradores, usando o e-mail institucional confirmado. A senha deve ser definida e transmitida pelo processo institucional.
2. Execute a consulta abaixo no SQL Editor como operador autorizado, substituindo os marcadores pelos dados de uma conta existente. Confira se foi criada exatamente uma linha. Repita para as três contas.
3. Para retirar o acesso à unidade, inative o vínculo em **Usuários**. Para revogar acesso a todas as unidades em definitivo, inative o perfil no banco e revogue sessões existentes via Supabase Auth.

```sql
with account as (
  select id,email from auth.users
  where id = '<UUID_DA_CONTA_CRIADA_NO_SUPABASE>'::uuid
    and email_confirmed_at is not null
), profile as (
  insert into public.profiles(id,full_name,email)
  select id,'<NOME_INSTITUCIONAL>',email from account
  on conflict (id) do update set full_name=excluded.full_name,email=excluded.email
  returning id
)
insert into public.unit_memberships(user_id,organizational_unit_id,role)
select p.id,u.id,'admin' from profile p
join public.organizational_units u on u.responsible_unit_code='2301701'
on conflict(user_id,organizational_unit_id) do nothing
returning user_id,organizational_unit_id;
```
