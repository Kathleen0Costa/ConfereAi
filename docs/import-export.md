# Importação SIAD e exportações

A importação aceita CSV UTF-8, inclusive BOM, com vírgula ou ponto e vírgula, e XLSX com a aba `Listagem SIAD`. O importador mantém os números patrimoniais como texto, verifica moeda no formato brasileiro e limita arquivos a 4 MB e 15.000 linhas. Para XLSX, mantenha os patrimônios como texto ou com uma máscara de zeros. O Excel não permite recuperar zeros que já foram perdidos na origem.

A prévia exibe amostra de até 20 registros e os primeiros 50 erros. As linhas válidas são processadas em uma transação. O hash impede processamento repetido da mesma combinação de arquivo e destino de resultados. As colunas oficiais têm tratamento separado das colunas de conferência. Incluir resultados exige confirmação e uma sessão ativa. A operação inteira é revertida se um resultado estiver fora do snapshot ou já tiver sido conferido.

O arquivo institucional original deve ser configurado em `INVENTORY_TEMPLATE_PATH`. O gerador lê uma cópia em memória, conserva os cabeçalhos existentes, aplica os dados do snapshot em ordem, limpa posições excedentes e estende estilos, alturas e validações de linhas. Ausência ou incompatibilidade do template impede gerar a planilha oficial. Os relatórios gerenciais XLSX, CSV e PDF continuam disponíveis.

Os testes automatizados verificam estrutura, formatação e validação em um modelo sintético criado em memória. O teste adicional executado com o XLSX institucional confirmou abas, colunas, cabeçalhos, filtros e integridade do arquivo de origem. Valide no Excel as listas de validação, as configurações de impressão e os demais recursos de formatação.
