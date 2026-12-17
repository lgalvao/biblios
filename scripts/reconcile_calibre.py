"""Read-only reconciliation of Biblios works with Calibre editions."""
import argparse
import csv
import hashlib
import json
import os
import re
import sqlite3
import unicodedata
from collections import Counter, defaultdict
from contextlib import closing
from datetime import datetime
from difflib import SequenceMatcher
from html.parser import HTMLParser
from pathlib import Path

HOME = Path.home()
STRONG, MULTI, REVIEW, NONE = 'Forte', 'Vários candidatos', 'Revisar', 'Sem correspondência'


def calibre_path():
    override = os.getenv('CALIBRE_OVERRIDE_DATABASE_PATH')
    if override:
        return Path(override)
    config = HOME / 'Library/Preferences/calibre/macos-env.txt'
    if config.exists():
        for line in config.read_text().splitlines():
            if line.startswith('CALIBRE_OVERRIDE_DATABASE_PATH='):
                return Path(line.split('=', 1)[1].strip())
    raise SystemExit('Informe o caminho do metadata.db com --calibre.')


def readonly(path):
    db = sqlite3.connect(path.resolve(strict=True).as_uri() + '?mode=ro', uri=True)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA query_only=ON')
    db.execute('BEGIN')
    return db


def fingerprint(path):
    digest = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def key(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.casefold()) if c.isalnum())


def base(title):
    return key(re.split(r'[:(\[]|\s+[–—-]\s+', title, 1)[0])


def without_article(title):
    return key(re.sub(r'^(the|a|an) +', '', title, flags=re.I))


def isbn_ok(value):
    value = re.sub(r'[-\s]', '', value.upper())
    if re.fullmatch(r'\d{9}[\dX]', value):
        return sum((10 - i) * (10 if d == 'X' else int(d)) for i, d in enumerate(value)) % 11 == 0
    return bool(re.fullmatch(r'97[89]\d{10}', value)) and sum(
        int(d) * (3 if i % 2 else 1) for i, d in enumerate(value)) % 10 == 0


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = False

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.hidden = True

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.hidden = False

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def clean(text):
    parser = PlainText()
    parser.feed(text or '')
    parser.close()
    return ' '.join(' '.join(parser.parts).split())


def read_editions(db):
    authors = defaultdict(list)
    for row in db.execute('SELECT book,name FROM books_authors_link JOIN authors ON author=authors.id ORDER BY books_authors_link.id'):
        authors[row['book']].append(row['name'].replace('|', ','))
    ids = defaultdict(dict)
    for book, kind, value in db.execute("SELECT book,type,val FROM identifiers WHERE type IN ('isbn','goodreads')"):
        ids[book][kind] = value
    return {i: dict(id=i, title=t, authors=authors[i], isbn=ids[i].get('isbn', ''),
                    goodreads=ids[i].get('goodreads', ''))
            for i, t in db.execute('SELECT id,title FROM books ORDER BY id')}


def load_details(db, editions, selected):
    columns = dict(db.execute("SELECT label,id FROM custom_columns WHERE datatype='int'"))
    # Page counts calculated from ebook files cannot verify print pagination.
    if 'palavras' in columns:
        table = 'custom_column_' + str(int(columns['palavras']))
        for i, value in db.execute(f'SELECT book,value FROM {table} WHERE value>0'):
            if i in selected:
                editions[i]['palavras'] = value
    sql = """SELECT b.pubdate, c.text,
        (SELECT group_concat(l.lang_code) FROM books_languages_link x JOIN languages l ON x.lang_code=l.id WHERE x.book=b.id),
        (SELECT group_concat(p.name) FROM books_publishers_link x JOIN publishers p ON x.publisher=p.id WHERE x.book=b.id)
        FROM books b LEFT JOIN comments c ON c.book=b.id WHERE b.id=?"""
    for i in selected:
        date, text, lang, publisher = db.execute(sql, (i,)).fetchone()
        year = (date or '')[:4]
        editions[i].update(year=year if year not in ('0101', '0001') else '', description=clean(text),
                           lang=lang or '', publisher=publisher or '')


def goodreads_links(path, books):
    links = {}
    if not path.exists():
        return links
    with path.open(encoding='utf-8-sig', newline='') as file:
        for row in csv.DictReader(file):
            i = int(row['ID Biblios'])
            b = books.get(i)
            if (row['Conclusão importada'] and b and key(b['title']) == key(row['Título'])
                    and key(b['author']) == key(row['Autor'])):
                links[i] = (row['Título Goodreads'], row['Autor Goodreads'], row['ID Goodreads'])
    return links


def match(books, editions, links):
    by_author, by_title, by_id = defaultdict(set), defaultdict(set), defaultdict(set)
    for i, e in editions.items():
        by_title[key(e['title'])].add(i)
        for name in e['authors']:
            by_author[key(name)].add(i)
        if e['goodreads']:
            by_id[e['goodreads']].add(i)
    alternatives = defaultdict(set)
    with Path(__file__).with_name('title_candidates.csv').open(encoding='utf8', newline='') as f:
        for row in csv.DictReader(f):
            alternatives[key(row['author']), key(row['title'])].add(key(row['candidate']))
    output = {}
    for i, b in books.items():
        title, author = key(b['title']), key(b['author'])
        aliases, names, linked = {title}, {author}, set()
        if i in links:
            alt, name, gid = links[i]
            aliases.add(key(alt))
            names.add(key(name))
            linked.update(by_id.get(gid, ()))
        aliases.update(alternatives.get((author, title), ()))
        aliases.discard('')
        names.discard('')
        candidates = linked | by_title[title] | set().union(*(by_author[a] for a in names))
        hits = []
        for j in sorted(candidates):
            e = editions[j]
            t = key(e['title'])
            same_author = any(key(a) in names for a in e['authors'])
            exact = t == title and any(key(a) == author for a in e['authors'])
            if exact:
                reason = 'Título e autor'
            elif j in linked:
                reason = 'ID Goodreads'
            elif same_author and t in aliases:
                reason = 'Título alternativo e autor'
            elif same_author and len(title) >= 5 and without_article(e['title']) == without_article(b['title']):
                reason = 'Artigo diferente'
            elif same_author and len(base(e['title'])) >= 5 and base(e['title']) in aliases:
                reason = 'Subtítulo ou edição'
            elif same_author and len(title) >= 6 and t.startswith(title) and re.match(r'(andother|andselected|otherstories|translatedby)', t[len(title):]):
                reason = 'Possível coletânea ou tradução'
            elif same_author and len(t) >= 8 and SequenceMatcher(None, title, t).ratio() >= .92:
                reason = 'Título semelhante'
            elif t == title and any(key(a.split()[-1]) == key(b['author'].split()[-1])
                                     for a in e['authors'] if a.strip()):
                reason = 'Título e sobrenome'
            else:
                continue
            reliable = exact and len(e['authors']) == 1 and author not in ('anonymous', 'unknown', '')
            hits.append((j, reason, reliable))
        status = NONE
        if len(hits) > 1:
            status = MULTI
        elif hits:
            status = STRONG if hits[0][2] else REVIEW
        output[i] = (status, hits)
    references = Counter(j for _, hits in output.values() for j, _, _ in hits)
    for i, (status, hits) in output.items():
        if status == STRONG and references[hits[0][0]] > 1:
            output[i] = (REVIEW, [(hits[0][0], 'Mesma edição em mais de um registro do Biblios', False)])
    return output


def missing(text):
    return not text.strip() or bool(re.fullmatch(r'A book from .+\.', text.strip(), re.I))


def reconcile(biblios, calibre, links_path):
    with closing(readonly(biblios)) as bdb, closing(readonly(calibre)) as cdb:
        books = {row['id']: dict(row) for row in bdb.execute(
            'SELECT id,title,author,country,year,pages,originalLanguage,description FROM books ORDER BY id')}
        editions = read_editions(cdb)
        links = goodreads_links(links_path, books)
        matches = match(books, editions, links)
        load_details(cdb, editions, {j for _, hits in matches.values() for j, _, _ in hits})
    return books, editions, matches

def build_rows(books, editions, matches):
    rows = []
    for i, (status, hits) in matches.items():
        book = books[i]
        desc = book['description'].strip()
        need = missing(desc)
        row = dict(id=i, title=book['title'], author=book['author'], status=status,
                   year=book['year'], language=book['originalLanguage'], pages=book['pages'],
                   gap='Vazia' if not desc else 'Genérica' if need else 'Preenchida',
                   candidates=[], priority=False)
        for j, reason, _ in hits:
            e = editions[j]
            text = e['description']
            isbn = e['isbn']
            check = ('Válido' if isbn_ok(isbn) else 'Inválido') if isbn else 'Ausente'
            candidate = dict(calibre=j, title=e['title'], author=' & '.join(e['authors']),
                             reason=reason, isbn=isbn, check=check, goodreads=e['goodreads'],
                             publisher=e['publisher'], year=e['year'], language=e['lang'],
                             words=e.get('palavras', ''), size=len(text), excerpt=text[:300])
            row['candidates'].append(candidate)
            if status == STRONG and need and len(text) >= 100 and not missing(text):
                row['priority'] = True
        rows.append(row)
    return rows


def safe_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(('=', '+', '-', '@')):
        return "'" + value
    return value


def write_csv(path, rows):
    with path.open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['ID Biblios', 'Obra', 'Autor', 'Classificação', 'Descrição Biblios',
                         'Ano da obra', 'Idioma original', 'Páginas Biblios (não verificadas)',
                         'Revisar descrição', 'ID Calibre', 'Título da edição', 'Autoria da edição',
                         'Critério', 'ISBN', 'Dígito verificador', 'ID Goodreads', 'Editora',
                         'Ano da edição', 'Idioma da edição', 'Palavras estimadas', 'Caracteres do comentário',
                         'Trecho para revisão'])
        for b in rows:
            for e in b['candidates'] or [{}]:
                values = [b[k] for k in ('id','title','author','status','gap','year','language','pages')]
                values.append('Sim' if b['priority'] else 'Não')
                values.extend(e.get(k, '') for k in ('calibre','title','author','reason','isbn','check',
                              'goodreads','publisher','year','language','words','size','excerpt'))
                writer.writerow(map(safe_cell, values))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--calibre', type=Path)
    parser.add_argument('--biblios', type=Path, default=Path(os.getenv('BIBLIOS_DB', HOME/'.biblios/biblios.db')))
    parser.add_argument('--goodreads', type=Path, default=HOME/'.biblios/reconcile/datas-goodreads.csv')
    args = parser.parse_args()
    os.umask(0o077)
    calibre = (args.calibre or calibre_path()).expanduser()
    biblios = args.biblios.expanduser()
    sources = [calibre, biblios]
    before = [fingerprint(p) for p in sources]
    books, editions, matches = reconcile(biblios, calibre, args.goodreads.expanduser())
    rows = build_rows(books, editions, matches)
    if before != [fingerprint(p) for p in sources]:
        raise SystemExit('Uma das bases mudou durante a leitura. Execute novamente.')
    if len(rows) != len(books) or any(b['priority'] and len(b['candidates']) != 1 for b in rows):
        raise ValueError('Resultado inconsistente')
    now = datetime.now()
    folder = HOME/'.biblios/reports'/now.strftime('calibre-%Y%m%d-%H%M%S-%f')
    folder.mkdir(parents=True)
    summary = dict(data=now.isoformat(timespec='seconds'), biblios=len(books), calibre=len(editions),
                   grupos=dict(Counter(b['status'] for b in rows)),
                   descricoes=sum(b['priority'] for b in rows),
                   sha256=dict(zip(('calibre','biblios'), before)))
    write_csv(folder/'conciliacao.csv', rows)
    template = Path(__file__).with_name('calibre_report.html').read_text(encoding='utf8')
    payload = json.dumps(dict(summary=summary, rows=rows), ensure_ascii=False).replace('<', r'\u003c')
    (folder/'relatorio.html').write_text(template.replace('/*DATA*/', payload), encoding='utf8')
    (folder/'resumo.json').write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding='utf8')
    print(folder)
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
