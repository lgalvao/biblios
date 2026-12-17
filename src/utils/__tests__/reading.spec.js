import { expect, it } from 'vitest'
import { mapCsvToBooks, parseCSVText } from '../catalogCsv'
import { readingHistory } from '../reading'

it('separates historical completions with no known date from annual totals', () => {
  const old = mapCsvToBooks(parseCSVText('Title,Author,Read\nA,B,1'))
  const books = mapCsvToBooks(parseCSVText(
    'Title,Author,Read,StartedOn,FinishedOn\nB,C,,2023-12-31,\nC,D,1,2024-12-31,2025-01-01\nD,E,1,,2024-02-29'
  ))
  expect(readingHistory([...old, ...books])).toEqual({
    inProgress: 1, undated: 1, years: [['2025', 1], ['2024', 1]]
  })
})
