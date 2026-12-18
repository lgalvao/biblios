# Biblios · plano de melhorias e retomada

Ponto de controle de 18/12/2026, após a integração de `origin/main` em `12aff25` e a conciliação local. O objetivo imediato é preservar a curadoria e elevar a qualidade dos dados e do código. Manter as datas implementadas. Adiar a investigação das datas restantes e novas funcionalidades.

## Como retomar em uma sessão nova

1. Ler este plano e o README. Conferir `git status -sb`, `git log -5 --oneline`, `node -v` e o valor de `BIBLIOS_DB`. Usar Node 24.12+ com npm e Python 3.9+. Executar `npm ci` se necessário.
2. A fonte de verdade é o SQLite privado em `~/.biblios/biblios.db`, salvo caminho explícito em `BIBLIOS_DB`. Rodar `npm run db:audit`. Comparar com o quadro abaixo. Havendo diferenças, verificar caminho, revisão e edições posteriores antes de agir.
3. Em outra máquina, transferir o backup privado mais recente, executar `npm run db:restore -- "/caminho/backup.db"` e auditar. O Git não contém um catálogo inicial. `npm run db:init` cria uma biblioteca vazia. Não importar CSV para recuperar o banco.
4. Usar `npm run dev` e abrir localhost:3000. Recarregar abas antigas após atualizações em lote. Para qualquer experimento, trabalhar em cópia descartável com caminho absoluto fora do projeto.
5. Biblios — World Literary Canon. Priorizar igualmente a exploração do cânone e a manutenção das fichas. Leituras são uma dimensão pessoal secundária. Manter validações locais e melhorias internas. Adiar descrições e datas. Não enviar textos extensos ao contexto.

## Experiência de uso

As duas tarefas principais têm o mesmo peso. Avaliar mudanças nos dois percursos antes de considerar a tela pronta.

- **Escolher a próxima leitura.** Ver os não lidos, refinar por região, idioma ou extensão e consultar os detalhes de uma obra sem perder o contexto.
- **Manter a biblioteca.** Cadastrar, localizar pelo título ou autor e corrigir uma ficha com acesso direto à edição.
- [x] Collection concentra pesquisa, consulta, cadastro e edição. Filtros de leitura em Filters. Estado da lista preservado ao alternar as abas. O cabeçalho mostra o acervo completo e o seletor de categoria é compartilhado.
- [x] Tabela responsiva com títulos em peso regular, edição por ícone e cabeçalhos ordenáveis pelo teclado. Validada de 320 a 1.366 pixels.
- [x] Overview mostra categorias, distribuição geográfica e histórica e tabelas de autores e idiomas. Histórico pessoal recolhido ao final. Atlas permite filtrar continente, região e país e exportar a busca local. Settings agrupa o editor geográfico, CSV, tema e comandos de manutenção.
- [ ] Considerar Timeline como perspectiva futura depois de estabilizar as três áreas principais.
- [x] Editor individual e em lote revisado. Diálogo com foco no título, leitura pessoal recolhida, duplicação indicada antes de salvar, erros de lote por linha e rascunhos separados por modo. Uma falha de gravação mantém o formulário aberto e bloqueia reenvio com revisão antiga. O rascunho fica só na memória enquanto o formulário estiver aberto.
- [x] Consulta externa isolada em `src/utils/workMetadata.js`. Edições manuais cancelam respostas pendentes. Não inferir país pelo local de publicação. Revisar sugestões de idioma, ano e páginas antes de salvar.
- [ ] Avaliar recuperação de rascunho após recarregar a página e comparação de versões conflitantes por campo.
- [ ] Dar contexto à busca sem resultados e testar a continuidade dos filtros ao alternar entre categorias e telas.
- [ ] Rever teclado, foco, contraste e tamanho dos alvos de toque nas telas de cadastro e edição.

## Ponto de controle verificado

O único acervo é o SQLite. Após consolidar sete pares e retirar a atribuição incorreta a Koeppen, há **1.841 obras**, 225 lidas, 196 com conclusão, 155 descrições vazias e 529 genéricas. Mantidos os IDs dos sobreviventes e a ordem relativa.

No SQLite há 1.276 grafias distintas de autor, 186 países e 96 idiomas. Nenhuma lacuna geográfica, divergência com o Atlas ou idioma indeterminado na auditoria. Integridade SQLite e ciclo de exportação/importação CSV verificados. As contagens incluem repetições. Uma descrição preenchida ainda pode precisar de revisão.

### Histórico da conciliação anterior à limpeza

- Base comum pública `d1e6adf`, SQLite anterior com 1.743 fichas e nova semente de `752dd51` após `prepareSeed`. Nenhum ID numérico coincidia em título e autor entre as duas bibliotecas antes da integração. A comparação literal produziu 1.719 pares únicos, quatro chaves repetidas, 16 linhas exclusivas locais e 108 exclusivas públicas.
- Entraram 106 obras no início da lista, com IDs locais 1744–1849, na ordem das linhas públicas 1–106. São 101 de Long verse e cinco de outras categorias. Preservados os 1.743 IDs, posições, descrições, datas, tags e mapeamentos anteriores. Duas mudanças em fichas existentes, uma marcação positiva de leitura trazida pelo Git e a padronização de Antigua and Barbuda. O ganho de nove leituras inclui oito obras novas. Nenhuma data inferida.
- Mantidas as duas partes de *Angels in America* em lugar de cadastrar também o conjunto. Mantida a coautoria de *The Travels*. Preservadas 13 outras fichas ausentes da semente e a segunda ocorrência de *The Queue*. Isso explica a diferença líquida de 15. Títulos iguais com autores diferentes continuam separados.
- As correções de idioma já estavam presentes. Três descrições públicas com corrupção nova de caracteres foram recuperadas da versão anterior do Git. O SQLite preservou os textos locais. A semente foi retirada do projeto na etapa seguinte. O histórico do Git ainda contém os arquivos antigos.
- Aplicação transacional após ensaio, comparação integral com o resultado esperado, nova revisão, segunda execução sem alteração na cópia, auditoria e confirmação da quantidade pela API. O script privado é específico desse ponto de controle. Não reutilizar seus IDs em outra biblioteca.

## Recuperação e privacidade · prioridade imediata

A cópia verificada após a revisão de UX é `~/Backups/Biblios/canon-vha50nrl/biblios.db`. O arquivo `~/Backups/Biblios/1841-cortes-NlT1kVUb.db` é anterior à revisão. A versão anterior aos reparos de texto é `~/Backups/Biblios/1841-koeppen.db`. A cópia anterior à correção de Koeppen fica em `~/Backups/Biblios/1842-aa06a727.db`. O diretório `~/.biblios/reports/dedup-aa06a727/` contém:

- `antes.db` com 1.849 registros, `depois.db` com 1.842, `SHA256SUMS` e o procedimento específico `consolidar.py`. Não reaplicar em outro banco.
- `legado.tar.gz` com arquivos anteriores e `limpeza.patch` com os ajustes intermediários. Os catálogos CSV e JSON, as listas históricas e seus scripts foram retirados da versão atual. Mantidos os padrões do Atlas e as hipóteses de tradução para consulta.
- `fila.csv` e `final.txt` com a fila anterior à retirada de 598. Relatório atualizado em `~/.biblios/reports/calibre-20261217-154738-419251/`. As filas anteriores estão desatualizadas.

O diretório histórico `~/Backups/Biblios/2026-12-17_153225-handoff/` contém o estado anterior à limpeza. O arquivo conciliado.db desse diretório ainda contém os sete pares.

Há também um backup anterior à migração em `~/Backups/Biblios/2026-12-17_144833/`. O stash local `5805b57` preserva arquivos antigos. Evitar aplicar o stash sobre a versão corrente. Os relatórios e os backups ficam fora do Git público.

Ensaio de recuperação a partir da raiz do projeto, em shell novo:

```sh
D="$HOME/Backups/Biblios/canon-vha50nrl"
(cd "$D" && shasum -a 256 -c SHA256SUMS) || exit 1
T=$(mktemp -d) || exit 1
export BIBLIOS_DB="$T/biblios.db"
npm run db:restore -- "$D/biblios.db" || exit 1
npm run db:audit && npm run dev
```

- [ ] Fazer uma segunda cópia criptografada em dispositivo independente. As cópias verificadas estão na mesma máquina. Testar a restauração e a leitura dos relatórios nesse destino.
- [ ] Para restauração real, conferir se há edições mais recentes, criar backup consistente com `npm run db:backup` se houver banco válido, parar os servidores e preservar o banco anterior com eventuais arquivos auxiliares em diretório separado. Executar db:restore no destino livre, auditar e reabrir. Nunca servir o backup original com Vite.
- [x] Export do Goodreads movido para `~/.biblios/imports/goodreads_library_export.csv` com SHA-256 conferido. Backups locais com permissão 0600. Testes HTTP em dev e preview com CSV e SQLite fictícios. Manter dados privados fora do projeto e API restrita à máquina local.

## Curadoria · próxima sequência

### 1. Corrigir problemas verificáveis

- [x] Recuperados os caracteres de 27 descrições. Evidências privadas em `~/.biblios/reports/textos-6xdQDNg3/alteracoes.json`. Histórico Git para 26 e [TripFiction](https://www.tripfiction.com/books/monkey-king-journey-to-the-west/) para a grafia em Monkey. Auditoria agora lista U+FFFD e textos acima de 4.000 caracteres.
- [x] Cortes estruturais nos IDs 866, 1160, 1210, 1417, 1418, 1578 e 1585. Originais, intervalos e hashes em `~/.biblios/reports/cortes-NlT1kVUb/`. Conferência estrutural sem leitura editorial integral.
- [x] Consolidar sete pares. IDs removidos → preservados: 317 → 315 (*Father and Son*), 589 → 561 (*The Queue*), 856 → 562 (*The Shrouded Woman*), 1636 → 671 (*The Hostage*), 1093 → 535 (*Hadriana in All My Dreams*, autor corrigido para René Depestre), 540 → 1500 (*Death in Spring*, preservada a descrição de 540), 549 → 785 (*The Confusions of Young Törless*). Nenhuma leitura, data ou tag afetada.
- [x] Avisar no cadastro, edição de título ou autor, lote e CSV. A comparação aproximada em `src/utils/duplicates.js` complementa a auditoria exata. Revisar falsos positivos e traduções sem palavras em comum manualmente.
- [x] Removida a ficha 598, atribuição incorreta de *The Hive* a Wolfgang Koeppen. Preservados *The Hothouse* (599) e *The Hive* de Camilo José Cela (1490).
- [ ] Revisar valores recorrentes como 250 páginas e ano 1950 apenas como indícios. Distinguir data original e edição. Preservar anos antigos e aproximações. Validar páginas em exemplar ou catálogo da editora com ISBN, formato e edição confirmados.

### 2. Descrições e Calibre · adiado

**Calibre sempre em leitura.** Nunca alterar biblioteca, banco, OPFs, plugins ou configurações. O caminho ativo vem de `CALIBRE_OVERRIDE_DATABASE_PATH` ou de `~/Library/Preferences/calibre/macos-env.txt`. A instalação verificada usa `~/Library/Application Support/Calibre Local Metadata/metadata.db` com 49.334 registros. Evitar cópias antigas. Páginas do plugin e número de palavras são estimativas. Excluir páginas do pareamento e da validação fina.

`npm run db:calibre` executa `scripts/reconcile_calibre.py` em leitura e verifica hashes. Produz HTML, CSV e JSON em `~/.biblios/reports/`. Não importa comentários. Cada linha corresponde a um par ou a uma obra sem candidato. Contar IDs Biblios distintos e excluir descrições preenchidas ao formar a fila.

| Classe | Obras | Pendentes |
|---|---:|---:|
| Forte | 538 | 19 |
| Vários candidatos | 377 | 17 |
| Revisar | 192 | 123 |
| Sem correspondência | 734 | 525 |
| Total | 1.841 | 684 |

- Já incorporadas 469 descrições em dois lotes, 288 fortes e 181 com múltiplos candidatos. Evidência em `~/.biblios/reports/descricoes-20261217/descricoes.csv` e `multiplos-20261217/curadoria.csv` sob a mesma raiz. A antiga fila de 116 está desatualizada.
- [ ] Começar pelas 19 fortes e 17 múltiplas. Descontar rejeições conhecidas. IDs 44, 470 e 1472 sem texto útil, 158 com OCR, 185 com biografia, 214 e 216 com comentário genérico compartilhado, 83 sem material suficiente. Reavaliar apenas com evidência melhor.
- [ ] Nas 123 de revisão, confirmar autor, título original, tradução, transliteração e escopo. Nas 525 restantes, pesquisar variantes e catálogos editoriais. `scripts/title_candidates.csv` contém hipóteses. Sobrenome, semelhança e dígito de ISBN isolados são insuficientes.
- [ ] Preferir sinopse específica em inglês quando disponível. Conferir coletâneas, adaptações, volumes, spoilers e notas pessoais. Não sobrescrever texto curado. Manter lacuna se a fonte for fraca.
- [ ] Criar importador reproduzível com simulação padrão, lista explícita de decisões, fonte, IDs de ambos os lados, hash do texto anterior, justificativa e recusa de revisão divergente. Registrar rejeições para evitar reapresentação. Exigir backup, transação, comparação dos campos autorizados, auditoria e segunda execução sem mudanças. Testar com bases fictícias.

### 3. Datas · adiado por decisão do usuário

Há 29 lidos sem conclusão e nenhum início registrado. Dos 19 casos anteriores, sete só tinham data de coletânea, dois não tinham data e dez eram incertos. As nove leituras incorporadas agora também estão sem data. Preservar as datas de 1º de janeiro até confirmar precisão.

- [ ] Usar o export privado do Goodreads e `~/.biblios/reconcile/datas-goodreads.csv`. Escolher a primeira conclusão datada entre edições individuais, usar somente Date Read, evitar Date Added e propagação de coletâneas. Sete divergências antigas já foram autorizadas e corrigidas. Não inferir início.
- [ ] Listar pendências em leitura com `SELECT id,title,author FROM books WHERE read=1 AND finishedOn IS NULL ORDER BY author,title`. Verificar identidade antes de gravar. Deixar histórico de releituras e filtro dedicado para etapa posterior.

## Engenharia e critérios de conclusão

- [x] Em 18/12/2026, zero alertas abertos na API do Dependabot e zero vulnerabilidades no npm audit do lockfile local, que já apresentava alterações antes desta etapa. Verificar novamente após mudanças de dependências.

- [ ] **Identidade.** Evitar reuso de IDs após remoção e substituição CSV. Testar reordenação total, homônimos, leituras privadas e reaplicação sem efeito. Para transportar a biblioteca inteira, usar exclusivamente backup SQLite.
- [x] Separar backups da camada HTTP em `server/backups.js`, validar substituição e revisão antes do backup, publicar arquivos 0600 após conferir integridade e revalidar a revisão na transação. Ensaiada restauração com igualdade de todas as linhas. Limite da API de 16 milhões de bytes UTF-8.
- [ ] **Persistência.** Ampliar testes das migrações em `server/library.js` e consolidar validação de campos entre cliente e servidor.
- [ ] **API e interface.** `server/api.js` atende GET/POST /api/books e GET /api/regions em dev e preview. Distribuição estática sozinha é insuficiente. Em `src/useLibrary.js` e `src/App.jsx`, testar duas abas, revisão obsoleta com HTTP 409, falha de rede e preservação de rascunho. Extrair lógica de BookTable, BookModal, MappingsEditor, WorldMap e Dashboard em passos pequenos com testes.
- [ ] **Importação e exportação.** `src/utils/catalogCsv.js` usa 12 colunas básicas e StartedOn/FinishedOn opcionais. Importação completa substitui o acervo e regenera IDs. CSV não guarda Atlas ou revisão. Exportação compacta de quatro colunas é apenas para consulta. Testar Unicode, aspas, multilinha, PDF, mensagens de perda e cancelamento.
- [ ] **Consistência.** Conferir aliases e agrupamentos do Reino Unido, Laos e Cabo Verde entre mapa, filtros, estatísticas e exportação. Cobrir Long verse, séculos, anos BC e perda de precisão em cleanYear. Consultar `src/utils/geography.js`, `atlasDefaults.js`, `catalogKeys.js`, `reading.js` e `server/catalogMaintenance.js`.
**Verificação local.** Executar os comandos abaixo antes de fechar uma etapa relevante. Conferir manualmente os fluxos alterados em uma cópia da biblioteca. O jsdom não verifica downloads reais.

```sh
npm ci
npm run lint
npm test -- --run
npm run build
python3 -B scripts/test_reconcile_calibre.py
T=$(mktemp -d) || exit 1
BIBLIOS_DB="$T/empty.db" npm run db:init && BIBLIOS_DB="$T/empty.db" npm run db:audit
```

Referência da entrega em instalação limpa com Node 26.7 e Python 3.9.6, 228 testes JavaScript e cinco Python. Antes de encerrar cada lote, atualizar este plano, separar evidências privadas, registrar totais antes/depois e revisar o diff público. Só depois da estabilização avaliar entidades de autor, obra e edição, traduções, eventos de leitura e expansão editorial.
