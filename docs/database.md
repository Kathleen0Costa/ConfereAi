# Modelo relacional

- A unidade concentra usuários por vínculo, complexos, servidores, patrimônio, inventários, importações e auditoria.
- Uma sala pertence a um complexo da unidade. O campo de lotação do servidor é preservado sem depender de uma sala.
- Os bens oficiais têm origem SIAD em campos próprios e dados de gestão nos campos atuais. Patrimônio atual e anterior são texto. Valor patrimonial é `numeric(16,2)`.
- Iniciar um rascunho copia a listagem oficial ativa para um snapshot ordenado. Uma restrição parcial protege a existência de uma única conferência ativa.
- Cada resultado referencia o item de snapshot, o bem e a unidade por uma chave composta. O banco calcula a reavaliação e aplica as regras de localização.
- Gravar conferência bloqueia a sessão para leitura e o bem para atualização. A função compara versões, atualiza o bem e grava histórico na mesma transação.
- A mudança de lotação de um servidor preserva vínculos patrimoniais existentes. A página do servidor indica os vínculos que exigem revisão.
- RLS exige unidade, perfil e vínculo ativos com papel administrativo. Escritas em snapshots, patrimônio oficial, histórico e auditoria passam pelas operações específicas.
- A conciliação administrativa pode vincular um bem fora da lista ao patrimônio oficial após o fim do inventário. O vínculo é auditado. Os dados que compõem a planilha histórica ficam preservados.
