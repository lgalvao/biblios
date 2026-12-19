# Biblios — World Literary Canon

[Plano de melhorias e retomada](./plano-melhorias.md)

Catálogo de literatura mundial em React e SQLite. **Collection** permite explorar e
editar obras. **Overview** apresenta a composição do acervo e inclui o histórico
pessoal em um painel recolhido. **Atlas** organiza as obras por continente, região
e país. A engrenagem abre **Settings**, com o editor do Atlas e as ferramentas do catálogo.

O cabeçalho resume o acervo inteiro. A categoria selecionada vale para as três
áreas. A busca e os filtros da Collection atuam apenas sobre a lista.

Use Node 24.12 ou posterior com o módulo nativo
`node:sqlite` e npm. Ambiente testado com Node 26.7.

## Uso

- Instale as dependências com `npm ci`.
- O único acervo é o SQLite em `~/.biblios/biblios.db`. Para recuperar a biblioteca
  em outra máquina, transfira o backup em canal privado e execute
  `npm run db:restore -- "/caminho/backup.db"` e depois `npm run db:audit`.
- Para começar do zero, `npm run db:init` cria uma biblioteca **vazia** com os
  mapeamentos iniciais do Atlas. Ambos os comandos recusam sobrescrever um banco.
  Se já existe uma biblioteca, basta iniciar o servidor.
- Execute `npm run dev` e abra http://localhost:3000. O build também funciona com
  `npm run build` seguido de `npm run preview`. A API local é necessária.
- Para usar outra base, defina `BIBLIOS_DB` com um caminho absoluto antes de
  executar os comandos, preferencialmente fora do diretório servido pelo Vite.
- Rode `npm test -- --run`, `npm run lint` e `npm run build` para verificar o projeto.

## Dados e recuperação

O banco guarda os livros, a ordem do catálogo e os mapeamentos do Atlas.
Guarde exportações pessoais fora do projeto, por exemplo em `~/.biblios/imports/`.
O servidor local bloqueia o acesso HTTP a arquivos CSV e SQLite. A importação
e a exportação pelo navegador continuam disponíveis.
O Git distribui o código. A sincronização entre máquinas é manual. Antes de
trocar de máquina, faça um backup atualizado e confira se o destino tem edições
independentes. Não alterne entre cópias sem conferir a versão usada.
Se duas abas salvarem a partir da mesma versão,
a segunda precisa recarregar e reaplicar a alteração.

Use `npm run db:backup` para criar uma cópia SQLite consistente. O comando
imprime o caminho da cópia. Guarde uma cópia em outro dispositivo. O banco
fica fora do Git. A cópia SQLite inclui os mapeamentos do Atlas e o contador
de IDs. O CSV completo inclui a coluna ID, mas omite os mapeamentos e o contador.
A importação CSV substitui o catálogo após confirmação. O servidor valida o lote e a revisão antes de criar o backup.
Se a cópia falhar ou outra conexão alterar o acervo durante o backup,
a substituição é cancelada. O limite de cada requisição é 16.000.000 bytes.

Para restaurar, pare os servidores, preserve o banco atual em outra pasta
com eventuais arquivos auxiliares e execute `npm run db:restore -- "/caminho/backup.db"`. Reinicie o servidor
e recarregue as abas. Para conferir um backup sem substituir a base, use
`BIBLIOS_DB=/caminho/backup.db npm run db:audit`. Para abrir a interface, use
`npm run preview` após o build com BIBLIOS_DB apontando para uma cópia descartável.

### Identidade das obras

Na primeira abertura, a versão 2 do banco preserva os IDs existentes e inicia o
contador no maior ID atual. Recarregue abas abertas antes da migração. Cada
cadastro recebe um novo ID na transação de gravação. Excluir uma obra não libera
o número. Desfazer recupera o registro original com o mesmo ID.

Ao editar um CSV completo, mantenha o ID junto à obra ao ordenar as linhas.
Uma base recém-criada aceita os IDs de um catálogo exportado. Em uma base já
utilizada, IDs desconhecidos, repetidos ou incompatíveis com título e autor
bloqueiam a substituição. Corrija título e autor simultaneamente pelo editor.
Para linhas sem ID, inclusive em arquivos antigos, o Biblios procura uma
correspondência única por título, autor e ano. Se houver ambiguidade, use uma
exportação com IDs. Linhas sem correspondência recebem IDs novos.
A exportação resumida de quatro colunas da Collection continua sendo um relatório.

## Explorar a coleção

Combine palavras de campos diferentes, como `Borges Argentina`. Use aspas para
buscar uma frase em um só campo, como `"The Door"`. **All fields** também pesquisa
descrições, anos, páginas, regiões e continentes. **Filters** permite combinar
autor, país, século, idioma, extensão e outros critérios.

Abra o título e escolha o autor, o país, o idioma ou o século para consultar
obras relacionadas no catálogo inteiro. **Back to previous results** recupera a
seleção anterior na sessão atual. **Clear filters** mantém a consulta digitada.

Em **Overview**, selecione uma categoria ou use **All** para explorar o cânone
inteiro. Abra uma barra ou linha para consultar as obras do indicador. A busca
na lista localiza nomes na dimensão ativa. O CSV em **Export** inclui todas as
linhas encontradas, na ordem escolhida, inclusive as de outras páginas.
Os relatórios PDF e Markdown cobrem o recorte da categoria inteira, com uma
seção de autores com duas ou mais obras. Para exportar estatísticas de uma
busca de obras específica, use **Export** na Collection.

No **Atlas**, escolha continente, região ou país. O painel do país inicia em ordem alfabética de título. Clique em Title, Author ou Year para ordenar e repita o clique para inverter. A tabela mostra título,
autor e ano e aceita uma busca contínua por título ou autor. Feche com Esc ou
clique no oceano. **View in Collection** abre o recorte sem os filtros anteriores
da tabela. Use **Back to Atlas** ou **Back to Overview** para retornar.

### Mapa local

A projeção Equal Earth preserva áreas relativas. As cores distinguem territórios
vizinhos e permanecem fixas entre filtros. Cinza indica ausência de obras no
recorte e dourado indica a seleção. O mapa usa as unidades cartográficas do
[Natural Earth 1:50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-details/),
versão 5.1.2, sem a Antártida. Os nomes literários associados à mesma geometria
continuam disponíveis separadamente.

O arquivo `src/data/atlas.topo.json` acompanha o projeto e dispensa acesso à rede
durante o uso. Para reproduzi-lo a partir do GeoJSON original, execute
`node scripts/build-atlas.js` ou forneça o caminho do arquivo local como argumento.
O script verifica o hash da fonte antes de gerar a topologia.

## Cadastro e edição

Use **Add work** para cadastrar e o lápis para editar. **Fetch Metadata** envia o
título ou autor informado ao Open Library e pode consultar o Google Books para
complementar a descrição. Confira as sugestões antes de salvar. Alterar um campo
durante a consulta cancela o preenchimento pendente.

Em **Batch add**, use uma obra por linha conforme o exemplo na tela. Corrija
as linhas indicadas antes de salvar. Alternar entre os modos mantém os dois
rascunhos enquanto o diálogo estiver aberto. Se ocorrer um conflito, copie
as alterações antes de fechar o formulário e recarregar a coleção.

## Duplicações

`npm run db:audit` mostra repetições e possíveis variantes de título e autor.
O cadastro, a edição de autoria ou título e a inclusão em lote avisam antes de
gravar. Na substituição via CSV, a comparação é interna ao arquivo. Confira os
pares antes de confirmar. Obras de mesmo nome, traduções e volumes podem exigir
decisão editorial. Não há exclusão automática.

## Histórico de leitura

Edite a obra para informar as datas opcionais de início e conclusão. Cada obra
guarda um par de datas. Informar a conclusão marca a obra como lida. A caixa
de seleção rápida permite registrar a leitura sem atribuir uma data. Ao
desmarcar uma obra com data de conclusão, o sistema pede confirmação antes
de apagar a conclusão e mantém o início.

O filtro In progress mostra obras iniciadas e ainda não concluídas. O painel
agrupa leituras pelo ano de conclusão e separa as sem data. O CSV completo
inclui StartedOn e FinishedOn no formato AAAA-MM-DD. O CSV resumido da
tabela mantém as quatro colunas originais.

## Qualidade do acervo

Execute `npm run db:audit` para verificar o SQLite em modo somente leitura.
A auditoria compara os campos de cada obra depois de exportar e reimportar
o CSV em memória. Mostra possíveis duplicatas por título e autor, divergências,
lacunas geográficas e descrições vazias ou genéricas. Uma coincidência de título
e autor pode representar edições distintas. A auditoria não exclui registros.

Para substituir o catálogo, use o CSV completo do Biblios. As doze colunas
originais são obrigatórias e as duas colunas de datas são opcionais.
Arquivos de outros serviços e exportações resumidas precisam de conversão
e revisão antes de qualquer substituição.

## Conferência com o Calibre

Execute `npm run db:calibre` com Python 3.9 ou superior. O script lê as duas
bases com SQLite em modo somente leitura e compara os hashes SHA-256 antes e
depois.

O caminho vem de `CALIBRE_OVERRIDE_DATABASE_PATH` no ambiente ou no arquivo
`~/Library/Preferences/calibre/macos-env.txt`. Para informar outro banco, use
`npm run db:calibre -- --calibre "/caminho/metadata.db"`. O Biblios aceita
`BIBLIOS_DB`. Se disponível, o relatório local de leituras
`~/.biblios/reconcile/datas-goodreads.csv` fornece títulos alternativos e IDs
para registros já conciliados. O argumento `--goodreads` permite indicar outro
relatório no mesmo formato. As hipóteses de tradução em
`scripts/title_candidates.csv` exigem revisão.

Cada execução cria uma pasta privada em `~/.biblios/reports`. Abra
`relatorio.html` no navegador. O CSV contém uma linha por par de registros
e uma linha para cada obra sem candidato. O JSON guarda totais e hashes.
O relatório contém trechos de comentários locais. Trate-o como privado.

Uma correspondência forte exige um único registro de cada lado e igualdade
do título e do autor após normalização. Casos de autoria múltipla, abreviações,
traduções e colisões ficam para revisão. O dígito verificador do ISBN não
comprova a identidade da edição. Os comentários podem conter resenhas ou
notas pessoais. Nunca use o ano ou idioma de uma tradução como substituto
automático dos originais. A contagem de páginas do Calibre é excluída.
Para conferir páginas impressas, identifique o ISBN, formato e editora da edição
e confronte com o catálogo da editora ou o exemplar.

Testes do conciliador: `python3 -B scripts/test_reconcile_calibre.py`.
