# Biblios — Plano de melhorias

## 1. Próxima etapa — Do Overview e do Atlas à Collection

Permitir que o usuário veja quais obras compõem cada indicador e volte à exploração sem perder a seleção.

- [ ] **Overview.** Tornar as barras dos gráficos e as linhas das tabelas acionáveis. Começar por país, autor e século. Depois cobrir idioma, região, continente, categoria, período e tag.
- [ ] **Atlas.** Adicionar “View in Collection” à seleção geográfica. Levar em conta continente, região, país, categoria e a busca local por título ou autor.
- [ ] **Collection.** Mostrar a origem da seleção e os critérios aplicados. Evitar que filtros anteriores ocultem obras do conjunto escolhido. Permitir remover cada critério e voltar à tela de origem com a seleção anterior.
- [ ] **Lacunas.** Distinguir países sem obras no cânone daqueles sem obras na categoria ou nos filtros atuais. Permitir ampliar a consulta quando houver obras fora do recorte.

### Como validar

- [ ] Ao abrir um indicador de 12 obras, conferir que a Collection apresenta as mesmas 12 e que a exportação contém esse conjunto.
- [ ] Testar agrupamentos como Américas, Ásia e Oceania e Reino Unido, além de períodos que atravessam séculos. Compartilhar as regras de agrupamento entre as telas.
- [ ] Verificar ida e volta com uma busca anterior na Collection, categoria global ativa e filtros no Atlas. Testar teclado, celular e temas claro e escuro.

## 2. Qualidade técnica e experiência de edição

- [ ] **Identificadores permanentes.** Transferir a geração de IDs para a persistência. Evitar reutilização após exclusão e definir como preservar a identidade das obras na reimportação de CSV, inclusive com homônimos e linhas reordenadas.
- [ ] **Validação e persistência.** Compartilhar as regras de validação entre formulário, importação e servidor. Ampliar testes locais de migração do SQLite, falhas de gravação e recuperação.
- [ ] **Rascunhos.** Permitir recuperar alterações após recarregar a página e comparar campos em conflito antes de salvar. Testar com duas abas e falha de rede.
- [ ] **Componentes.** Separar lógica de filtros, edição e agregação da apresentação em BookTable, BookModal, Dashboard, MapView e MappingsEditor. Fazer uma extração por vez, com testes de regressão.
- [ ] **Acessibilidade.** Rever foco, contraste, navegação por teclado e alvos de toque no cadastro individual e em lote.
- [ ] **Importação e relatórios.** Conferir Unicode, aspas e campos multilinha em CSV, caracteres especiais em PDF e avisos de perda de dados antes de substituir a coleção.
- [ ] **Proteção do acervo.** Criar uma cópia criptografada em dispositivo independente e testar a restauração do SQLite e dos relatórios privados.

## 3. Para depois da estabilização

- [ ] Avaliar a Timeline como forma de explorar o cânone por período histórico.
- [ ] Retomar a curadoria de anos, páginas e descrições com registro das fontes e simulação antes de importar. Consultar o Calibre somente em leitura e excluir suas estimativas de páginas da validação.
- [ ] Retomar as datas pendentes do Goodreads usando a primeira conclusão registrada em edição individual. Não inferir datas a partir de coletâneas ou da inclusão na estante.
