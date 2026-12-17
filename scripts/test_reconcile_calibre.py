import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from reconcile_calibre import (match, clean, isbn_ok, readonly, load_details, safe_cell,
                               STRONG, REVIEW, MULTI, NONE)


def edition(title='A Hora da Estrela', author='Clarice Lispector'):
    return dict(title=title, authors=[author], goodreads='')


class Reconciliation(unittest.TestCase):
    def setUp(self):
        self.book = dict(title='A Hora da Estrela', author='Clarice Lispector')

    def classify(self, *editions):
        return match({1: self.book}, dict(enumerate(editions)), {})[1][0]

    def test_one_to_one(self):
        self.assertEqual(self.classify(edition('A HORA DA ESTRELA')), STRONG)
        self.assertEqual(self.classify(edition(), edition()), MULTI)
        self.assertEqual(self.classify(edition(author='Outro Autor')), NONE)
        self.assertEqual(self.classify(edition(author='C. Lispector')), REVIEW)
        self.assertEqual(self.classify(edition('A Hora da Estrela: uma edição')), REVIEW)

    def test_colliding_catalog_rows(self):
        results = match({1: self.book, 2: self.book}, {1: edition()}, {})
        self.assertEqual([s for s, _ in results.values()], [REVIEW, REVIEW])

    def test_translation_is_not_a_confirmed_edition(self):
        links = {1: ('The Hour of the Star', 'Clarice Lispector', '1234')}
        result = match({1: self.book}, {4: edition('The Hour of the Star')}, links)
        self.assertEqual(result[1][0], REVIEW)

    def test_identifiers_and_html(self):
        self.assertTrue(isbn_ok('978-0-14-191347-6'))
        self.assertTrue(isbn_ok('0-8044-2957-X'))
        self.assertFalse(isbn_ok('9780141913470'))
        self.assertEqual(clean('<p>Olá &amp; mundo</p><script>x</script>'), 'Olá & mundo')
        self.assertEqual(safe_cell('=A1'), "'=A1")

    def test_readonly_and_no_page_queries(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'metadata.db'
            with closing(sqlite3.connect(path)) as db:
                db.executescript("""CREATE TABLE custom_columns(label,id,datatype);
                  INSERT INTO custom_columns VALUES('paginas',6,'int'),('palavras',7,'int');
                  CREATE TABLE custom_column_7(book,value);
                  INSERT INTO custom_column_7 VALUES(1,60000);
                  CREATE TABLE books(id,pubdate);
                  INSERT INTO books VALUES(1,'2025');
                  CREATE TABLE comments(book,text);
                  CREATE TABLE books_languages_link(book,lang_code);
                  CREATE TABLE languages(id,lang_code);
                  CREATE TABLE publishers(id,name);
                  CREATE TABLE books_publishers_link(book,publisher);""")
            with closing(readonly(path)) as db:
                with self.assertRaises(sqlite3.OperationalError):
                    db.execute('DELETE FROM books')
                data = {1: edition()}
                load_details(db, data, {1})
                self.assertEqual(data[1]['palavras'], 60000)
                self.assertNotIn('paginas', data[1])


if __name__ == '__main__':
    unittest.main()
