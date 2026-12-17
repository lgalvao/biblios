# Biblios · plano de melhorias e retomada

Ponto de controle de 17/12/2026, após a integração de `origin/main` em `12aff25` e a conciliação local. O objetivo imediato é preservar a curadoria e elevar a qualidade dos dados e do código. Manter as datas implementadas. Adiar a investigação das datas restantes e novas funcionalidades.

## Como retomar em uma sessão nova

1. Ler este plano e o README. Conferir `git status -sb`, `git log -5 --oneline`, `node -v` e o valor de `BIBLIOS_DB`. Usar Node 24.12+ com npm e Python 3.9+. Executar `npm ci` se necessário.
2. A fonte de verdade é o SQLite privado em `~/.biblios/biblios.db`, salvo caminho explícito em `BIBLIOS_DB`. Rodar `npm run db:audit`. Comparar com o quadro abaixo. Havendo diferenças, verificar caminho, revisão e edições posteriores antes de agir.
3. Em outra máquina, recuperar o **backup privado conciliado**. Um clone traz somente a semente pública. `npm run db:init` cria outra biblioteca e atribui IDs incompatíveis com os relatórios locais. Nunca importar o CSV público por cima da curadoria.
4. Usar `npm run dev` e abrir localhost:3000. Recarregar abas antigas após atualizações em lote. Para qualquer experimento, trabalhar em cópia descartável com caminho absoluto fora do projeto.
5. Começar pela redundância do backup e pela revisão dos caracteres corrompidos. Para descrições, usar a fila **final**. Recalcular contagens após cada lote.

## Ponto de controle verificado

| Indicador | SQLite conciliado | Instalação nova |
|---|---:|---:|
| Registros | 1.849 | 1.834 |
| Lidos | 224 | 209 |
| Com conclusão | 196 | 0 |
| Descrições vazias | 157 | 312 |
| Descrições genéricas | 534 | 834 |

No SQLite há 1.277 grafias distintas de autor, 186 países e 96 idiomas. Nenhuma lacuna geográfica, divergência com o Atlas ou idioma indeterminado na auditoria. Integridade SQLite e ciclo de exportação/importação CSV verificados. As contagens incluem repetições. Uma descrição preenchida ainda pode precisar de revisão.

### Conciliação concluída

- Base comum pública `d1e6adf`, SQLite anterior com 1.743 fichas e nova semente de `752dd51` após `prepareSeed`. Nenhum ID numérico coincidia em título e autor entre as duas bibliotecas antes da integração. A comparação literal produziu 1.719 pares únicos, quatro chaves repetidas, 16 linhas exclusivas locais e 108 exclusivas públicas.
- Entraram 106 obras no início da lista, com IDs locais 1744–1849, na ordem das linhas públicas 1–106. São 101 de Long verse e cinco de outras categorias. Preservados os 1.743 IDs, posições, descrições, datas, tags e mapeamentos anteriores. Duas mudanças em fichas existentes, uma marcação positiva de leitura trazida pelo Git e a padronização de Antigua and Barbuda. O ganho de nove leituras inclui oito obras novas. Nenhuma data inferida.
- Mantidas as duas partes de *Angels in America* em lugar de cadastrar também o conjunto. Mantida a coautoria de *The Travels*. Preservadas 13 outras fichas ausentes da semente e a segunda ocorrência de *The Queue*. Isso explica a diferença líquida de 15. Títulos iguais com autores diferentes continuam separados.
- As correções de idioma já estavam presentes. Três descrições públicas com corrupção nova de caracteres foram recuperadas da versão anterior do Git. O SQLite preservou os textos locais. A semente pública continua independente por privacidade.
- Aplicação transacional após ensaio, comparação integral com o resultado esperado, nova revisão, segunda execução sem alteração na cópia, auditoria e confirmação da quantidade pela API. O script privado é específico desse ponto de controle. Não reutilizar seus IDs em outra biblioteca.

## Recuperação e privacidade · prioridade imediata

Diretório privado desta entrega em `~/Backups/Biblios/2026-12-17_153225-handoff/`.

| Arquivo | Uso |
|---|---|
| `conciliado.db` | Cópia final de 1.849 registros para recuperação |
| `biblios.db` | Estado de 1.743 registros antes da conciliação |
| `base-publica.json`, `semente.db`, `conciliar.py` | Entradas públicas e procedimento pontual da integração |
| `semente-final.db` | Teste de instalação após recuperar os três textos |
| `comparacao-semente.csv`, `anterior.patch`, `data.*`, `relatorios.tar.gz` | Histórico e evidência anteriores à integração |
| `relatorio-final/`, `fila-final.csv` | Conciliação Calibre atual e pares com descrição pendente |

Há também um backup anterior à migração em `~/Backups/Biblios/2026-12-17_144833/`. O stash local `5805b57` preserva arquivos antigos. Evitar aplicar o stash sobre a versão corrente. Os relatórios e os backups ficam fora do Git público.

Ensaio de recuperação a partir da raiz do projeto, em shell novo:

```sh
D="$HOME/Backups/Biblios/2026-12-17_153225-handoff"
(cd "$D" && shasum -a 256 -c SHA256SUMS) || exit 1
T=$(mktemp -d) || exit 1
cp "$D/conciliado.db" "$T/biblios.db" || exit 1
export BIBLIOS_DB="$T/biblios.db"
npm run db:audit && npm run dev
```

- [ ] Fazer uma segunda cópia criptografada em dispositivo independente. As cópias verificadas estão na mesma máquina. Testar a restauração e a leitura dos relatórios nesse destino.
- [ ] Para restauração real, conferir se há edições mais recentes, criar backup consistente com `npm run db:backup` se houver banco válido, parar os servidores e preservar o banco anterior com eventuais arquivos auxiliares em diretório separado. Copiar o arquivo validado para o caminho ativo, restringir permissões, auditar e reabrir. Nunca servir o backup original com Vite.
- [ ] Retirar exportações pessoais do diretório servido ou bloquear acesso no Vite. O .gitignore protege apenas o Git. Manter API em loopback, sem exposição em rede. Validar bloqueio por HTTP e revisar permissões de backups.

## Curadoria · próxima sequência

### 1. Corrigir problemas verificáveis

- [ ] Examinar as 27 descrições com o caractere de substituição `�` e as sete acima de 4.000 caracteres. Recuperar a grafia de fonte comprovada, registrar evidência e verificar se houve truncamento, OCR, publicidade ou notas pessoais. Separar correções públicas de textos privados.
- [ ] Revisar quatro pares locais antes de qualquer exclusão. *Father and Son* 315/317, *The Queue* 561/589 e *The Shrouded Woman* 562/856 têm campos iguais. *The Hostage* 671/1636 diverge na descrição. Verificar obra, edição e intenção da lista. Só consolidar com confirmação, mapa de IDs, preservação de leituras, ordem, tags e referências e teste de reversão.
- [ ] Revisar valores recorrentes como 250 páginas e ano 1950 apenas como indícios. Distinguir data original e edição. Preservar anos antigos e aproximações. Validar páginas em exemplar ou catálogo da editora com ISBN, formato e edição confirmados.

### 2. Descrições e Calibre

**Calibre sempre em leitura.** Nunca alterar biblioteca, banco, OPFs, plugins ou configurações. O caminho ativo vem de `CALIBRE_OVERRIDE_DATABASE_PATH` ou de `~/Library/Preferences/calibre/macos-env.txt`. A instalação verificada usa `~/Library/Application Support/Calibre Local Metadata/metadata.db` com 49.334 registros. Evitar cópias antigas. Páginas do plugin e número de palavras são estimativas. Excluir páginas do pareamento e da validação fina.

`npm run db:calibre` executa `scripts/reconcile_calibre.py` em leitura e verifica hashes. Produz HTML, CSV e JSON em `~/.biblios/reports/`. Não importa comentários. Cada linha corresponde a um par ou a uma obra sem candidato. Contar IDs Biblios distintos e excluir descrições preenchidas ao formar a fila.

| Classe | Obras | Pendentes |
|---|---:|---:|
| Forte | 537 | 18 |
| Vários candidatos | 378 | 17 |
| Revisar | 194 | 125 |
| Sem correspondência | 740 | 531 |
| Total | 1.849 | 691 |

- Já incorporadas 469 descrições em dois lotes, 288 fortes e 181 com múltiplos candidatos. Evidência em `~/.biblios/reports/descricoes-20261217/descricoes.csv` e `multiplos-20261217/curadoria.csv` sob a mesma raiz. A antiga fila de 116 está desatualizada.
- [ ] Começar pelas 18 fortes e 17 múltiplas. Descontar rejeições conhecidas. IDs 44, 470 e 1472 sem texto útil, 158 com OCR, 185 com biografia, 214 e 216 com comentário genérico compartilhado, 83 sem material suficiente. Reavaliar apenas com evidência melhor.
- [ ] Nas 125 de revisão, confirmar autor, título original, tradução, transliteração e escopo. Nas 531 restantes, pesquisar variantes e catálogos editoriais. `scripts/title_candidates.csv` contém hipóteses. Sobrenome, semelhança e dígito de ISBN isolados são insuficientes.
- [ ] Preferir sinopse específica em inglês quando disponível. Conferir coletâneas, adaptações, volumes, spoilers e notas pessoais. Não sobrescrever texto curado. Manter lacuna se a fonte for fraca.
- [ ] Criar importador reproduzível com simulação padrão, lista explícita de decisões, fonte, IDs de ambos os lados, hash do texto anterior, justificativa e recusa de revisão divergente. Registrar rejeições para evitar reapresentação. Exigir backup, transação, comparação dos campos autorizados, auditoria e segunda execução sem mudanças. Testar com bases fictícias.

### 3. Datas · adiado por decisão do usuário

Há 28 lidos sem conclusão e nenhum início registrado. Dos 19 casos anteriores, sete só tinham data de coletânea, dois não tinham data e dez eram incertos. As nove leituras incorporadas agora também estão sem data. Preservar as datas de 1º de janeiro até confirmar precisão.

- [ ] Usar o export privado do Goodreads e `~/.biblios/reconcile/datas-goodreads.csv`. Escolher a primeira conclusão datada entre edições individuais, usar somente Date Read, evitar Date Added e propagação de coletâneas. Sete divergências antigas já foram autorizadas e corrigidas. Não inferir início.
- [ ] Listar pendências em leitura com `SELECT id,title,author FROM books WHERE read=1 AND finishedOn IS NULL ORDER BY author,title`. Verificar identidade antes de gravar. Deixar histórico de releituras e filtro dedicado para etapa posterior.

## Engenharia e critérios de conclusão

- [ ] **Segurança prioritária.** O GitHub sinalizou 41 alertas de dependências no push de 17/12, incluindo um crítico e 14 altos. Conferir o estado atual no [Dependabot](https://github.com/lgalvao/biblios/security/dependabot), comparar com npm audit no lockfile atual e separar dependências de produção e desenvolvimento. Priorizar exposição real e gravidade, atualizar em lotes pequenos e verificar testes, build e alertas restantes.

- [ ] **Próximas atualizações do catálogo.** Criar identidade persistente independente de posição, título e ID sequencial. Guardar versão de origem e correspondências. Comparar em três vias a última semente, o SQLite e a nova semente. Exibir inclusões, renomeações, divisões, remoções, repetições e conflitos por campo. Nunca apagar automaticamente. Testar reordenação total, homônimos, leituras privadas e reaplicação sem efeito.
- [ ] **Persistência.** Em `server/library.js`, esquema v1, `books` ordenada por position e `library` com mappings e revision. Ampliar testes de migrações, rollback, IDs reutilizados e concorrência. Centralizar validações de datas, páginas e Atlas. Validar substituições antes do backup e garantir recuperação de falhas.
- [ ] **API e interface.** `server/api.js` atende GET/POST /api/books e GET /api/regions em dev e preview. Distribuição estática sozinha é insuficiente. Em `src/useLibrary.js` e `src/App.jsx`, testar duas abas, revisão obsoleta com HTTP 409, falha de rede e preservação de rascunho. Extrair lógica de BookTable, BookModal, MappingsEditor, WorldMap e Dashboard em passos pequenos com testes.
- [ ] **Importação e exportação.** `src/utils/catalogCsv.js` usa 12 colunas básicas e StartedOn/FinishedOn opcionais. Importação completa substitui o acervo e regenera IDs. CSV não guarda Atlas ou revisão. Exportação compacta de quatro colunas é apenas para consulta. Testar Unicode, aspas, multilinha, PDF, mensagens de perda e cancelamento.
- [ ] **Consistência.** Conferir aliases e agrupamentos do Reino Unido, Laos e Cabo Verde entre mapa, filtros, estatísticas e exportação. Cobrir Long verse, séculos, anos BC e perda de precisão em cleanYear. Consultar `src/utils/geography.js`, `atlasDefaults.js`, `catalogKeys.js`, `reading.js` e `server/catalogMaintenance.js`.
- [ ] **Legado.** Inventariar data.csv, src/data/data.csv, caches, listas e scripts antigos de páginas e Calibre. Documentar origem e consumidores antes de arquivar. Não executar `src/data/merge_calibre.py`. A inicialização usa apenas src/data/data.json e src/data/region-mapping.json com prepareSeed. Evitar novas fontes paralelas.
- [ ] **Automação.** Adicionar CI com os comandos abaixo em diretório temporário. Incluir ensaio de backup/restauração e navegador real para CRUD, datas, duas abas, Atlas, CSV e PDF. Os testes jsdom emitem avisos de navegação em downloads. A validação de navegador real continua pendente.

```sh
npm ci
npm run lint
npm test -- --run
npm run build
python3 -B scripts/test_reconcile_calibre.py
T=$(mktemp -d) || exit 1
BIBLIOS_DB="$T/seed.db" npm run db:init && BIBLIOS_DB="$T/seed.db" npm run db:audit
```

Referência da entrega em instalação limpa com Node 26.7 e Python 3.9.6, 207 testes JavaScript e cinco Python. Antes de encerrar cada lote, atualizar este plano, separar evidências privadas, registrar totais antes/depois e revisar o diff público. Só depois da estabilização avaliar entidades de autor, obra e edição, traduções, eventos de leitura e expansão editorial.
