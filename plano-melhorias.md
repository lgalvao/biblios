# Biblios — Plano de melhorias

## 1. UX da Collection e manutenção do acervo

Diagnóstico de 19/12/2026 em 1366×768, 820×680 e 375×812, com revisão do código. Propostas em ordem de execução. Dar o mesmo peso a explorar o cânone e a cadastrar, pesquisar e corrigir obras. Manter leitura como informação secundária.

### P1 — Encontrar obras e explorar sem perder contexto

- [ ] **Distinguir filtrar de explorar** (`BookTable.explore`, `WorkDetails`). Buscar “Diaries” e clicar em Franz Kafka na linha restringe os resultados atuais. O mesmo nome no detalhe limpa a consulta e abre o conjunto do autor. Explicitar o alcance de cada ação. Testar também país e idioma. O retorno guarda só uma etapa em `previousView`. Permitir voltar de autor → país → autor → busca original com filtros, ordenação, obra aberta, foco e rolagem restaurados. Preservar o retorno ao Overview e ao Atlas.
- [ ] **Rever a tabela por largura** (`BookTable`, `App.css`). Entre 768 e 991 px, ano e páginas desaparecem da linha, embora reapareçam abaixo de 768 px. Priorizar ano e autor também no tablet. No celular, melhorar contraste dos metadados e separar a área do título da bandeira que aplica filtro. Conferir títulos longos e ordenação sem rolagem horizontal. Manter o ícone de edição sem rótulo visual.
- [ ] **Facilitar correções e uso por teclado.** Autor, país, idioma e categoria usam spans clicáveis sem acesso por Tab. Usar botões com foco visível e nomes que indiquem a ação. Editar e excluir ficam lado a lado em alvos de cerca de 27 px de largura. Dar destaque à edição, afastar a exclusão e preservar a confirmação. Testar com toque, Tab, Enter e Espaço.
- [ ] **Dar acesso rápido aos detalhes úteis** (`WorkDetails`). No celular, a descrição vem antes dos dados bibliográficos e das ações relacionadas. Colocar os dados e atalhos essenciais no início e oferecer expansão para textos longos. Testar com descrições sintéticas longas e ausentes, mantendo o título identificável e o recolhimento pela aba Collection.

### P2 — Cadastro, exportação e Settings

- [ ] **Revisar sugestões externas** (`BookModal.handleFetchMetadata`). Fetch Metadata preenche campos vazios e identifica a obra encontrada, mas não destaca quais valores entraram. Sinalizar campos sugeridos e permitir desfazer o preenchimento sem perder correções manuais. Testar com respostas simuladas, inclusive edições divergentes.
- [ ] **Antecipar problemas no lote.** Batch add mostra a contagem de entradas antes de validar o conteúdo. O envio exige páginas positivas, enquanto o cadastro individual permite omitir páginas. Alinhar a regra com a validação compartilhada da seção 2, sem inventar estimativas. Exibir linhas inválidas e duplicatas antes de gravar e manter o texto disponível para correção.
- [ ] **Diferenciar os arquivos exportados** (`BookTable`, `ReportActions`, `CatalogTools`). A Collection reúne sete ações de lista e estatísticas. O CSV de quatro colunas omite até o ano e não serve para restaurar o acervo. Indicar campos e escopo antes do download, priorizar a lista filtrada e agrupar relatórios. Manter o CSV completo claramente identificado em Settings e distinguir o backup SQLite.
- [ ] **Separar ações de manutenção.** Settings mistura tema, Atlas Editor, exportação, substituição integral por CSV e comandos locais. Isolar a substituição das ações comuns. A confirmação atual compara quantidades e anuncia backup. Acrescentar prévia de perdas conforme seção 2. Testar cancelamento e substituição somente em base descartável.

Ao concluir cada bloco, verificar temas claro e escuro, teclado e toque nas três larguras acima. Conferir que a navegação entre Collection, Overview e Atlas mantém os menus estáveis. Remover do plano os itens concluídos.

## 2. Qualidade técnica e experiência de edição

- [ ] **Validação e persistência.** Compartilhar as regras de validação entre formulário, importação e servidor. Ampliar testes locais de migração do SQLite, falhas de gravação e recuperação.
- [ ] **Rascunhos.** Permitir recuperar alterações após recarregar a página e comparar campos em conflito antes de salvar. Testar com duas abas e falha de rede.
- [ ] **Componentes.** Separar lógica de filtros, edição e agregação da apresentação em BookTable, BookModal, Dashboard, MapView e MappingsEditor. Fazer uma extração por vez, com testes de regressão.
- [ ] **Acessibilidade.** Rever foco, contraste, navegação por teclado e alvos de toque no cadastro individual e em lote.
- [ ] **Importação e relatórios.** Conferir Unicode, aspas e campos multilinha em CSV, caracteres especiais em PDF e avisos de perda de dados antes de substituir a coleção.
- [ ] **Proteção do acervo.** Criar uma cópia criptografada em dispositivo independente e testar a restauração do SQLite e dos relatórios privados.

## 3. Para depois da estabilização

- [ ] Revisar as classificações históricas das nações do Reino Unido no relatório privado `~/.biblios/reports/uk-history-*.csv`. O CSV perdeu granularidade antes da migração para SQLite (comparar `e67b60b` e `82b2727`). Das 144 obras gravadas como UK em 19/12/2026, 81 têm correspondência histórica por título, autor e ano (67 England, 8 Scotland, 3 Wales, 3 Northern Ireland). Validar essas correspondências antes de restaurar e investigar as 63 restantes sem inferir nacionalidade pelo autor. Preservar as nações na Collection e no Overview, com agrupamento territorial e detalhamento no Atlas. Fazer backup e simular antes de gravar.
- [ ] Avaliar a Timeline como forma de explorar o cânone por período histórico.
- [ ] Retomar a curadoria de anos, páginas e descrições com registro das fontes e simulação antes de importar. Consultar o Calibre somente em leitura e excluir suas estimativas de páginas da validação.
- [ ] Retomar as datas pendentes do Goodreads usando a primeira conclusão registrada em edição individual. Não inferir datas a partir de coletâneas ou da inclusão na estante.
