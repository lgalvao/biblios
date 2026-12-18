import { centuryLabel, centuryOf } from '../utils/collectionSearch'

export default function WorkDetails({ book, onAuthor, onCountry, onCentury, onLanguage }) {
  const century = centuryOf(book.year)
  const description = book.description?.trim()
  const hasDescription = description && !/^A book from .+\.$/i.test(description)
  return (
    <section className="work-details" aria-label={`Details for ${book.title}`}>
      <div>
        <h3>Description</h3>
        <p className={hasDescription ? '' : 'text-muted'}>{hasDescription ? description : 'No description available for this work.'}</p>
      </div>
      <div>
        <h3>Explore related works</h3>
        <div className="related-works">
          {book.author && <button onClick={() => onAuthor(book.author)}>{book.author}</button>}
          {book.country && <button onClick={() => onCountry(book.country)}>{book.country}</button>}
          {book.originalLanguage && <button onClick={() => onLanguage(book.originalLanguage)}>{book.originalLanguage}</button>}
          {!!century && <button onClick={() => onCentury(century)}>{centuryLabel(century)}</button>}
        </div>
        <p>{[book.year, book.category, book.pages && book.pages + ' pages'].filter(Boolean).join(' · ')}</p>
        <p>{[book.region, book.continent].filter(Boolean).join(' · ')}</p>
        {!!book.tags?.length && <p>{book.tags.join(' · ')}</p>}
        <p className="text-body-secondary small mt-2">
          {book.read ? 'Read' : book.startedOn ? 'In progress' : 'Unread'}
          {book.startedOn && <> · Started on <time>{book.startedOn}</time></>}
          {book.finishedOn && <> · Finished on <time>{book.finishedOn}</time></>}
        </p>
      </div>
    </section>
  )
}
