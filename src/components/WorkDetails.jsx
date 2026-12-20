import { useId } from 'react'
import { centuryLabel, centuryOf } from '../utils/collectionSearch'

const previewLength = 320

export default function WorkDetails({
  ref, book, onAuthor, onCountry, onCentury, onLanguage,
  descriptionExpanded, onToggleDescription
}) {
  const descriptionId = useId()
  const century = centuryOf(book.year)
  const bibliographicFacts = [book.year, book.category, book.pages && book.pages + ' pages'].filter(Boolean)
  const geography = [book.region, book.continent].filter(Boolean)
  const description = book.description?.trim()
  const hasDescription = description && !/^A book from .+\.$/i.test(description)
  const excerpt = hasDescription ? Array.from(description.replace(/\s+/g, ' ')) : []
  const longDescription = excerpt.length > previewLength
  let displayedDescription = description
  if (longDescription && !descriptionExpanded) {
    const preview = excerpt.slice(0, previewLength).join('')
    const lastSpace = preview.lastIndexOf(' ')
    displayedDescription = (lastSpace > previewLength * .8 ? preview.slice(0, lastSpace) : preview) + '…'
  }
  return (
    <section ref={ref} className="work-details" aria-label={`Details for ${book.title}`}>
      <h3 className="work-details-title">{book.title}</h3>
      <div className="work-facts">
        {!!bibliographicFacts.length && <p>{bibliographicFacts.join(' · ')}</p>}
        {!!geography.length && <p>{geography.join(' · ')}</p>}
        {!!book.tags?.length && <p>{book.tags.join(' · ')}</p>}
        <h4>Explore the full collection</h4>
        <div className="related-works">
          {book.author && <button type="button" data-explore="author" onClick={() => onAuthor(book.author)}>{book.author}</button>}
          {book.country && <button type="button" data-explore="country" onClick={() => onCountry(book.country)}>{book.country}</button>}
          {book.originalLanguage && <button type="button" data-explore="language" onClick={() => onLanguage(book.originalLanguage)}>{book.originalLanguage}</button>}
          {!!century && <button type="button" data-explore="century" onClick={() => onCentury(century)}>{centuryLabel(century)}</button>}
        </div>
        <p className="text-body-secondary small mt-2">
          {book.read ? 'Read' : book.startedOn ? 'In progress' : 'Unread'}
          {book.startedOn && <> · Started on <time>{book.startedOn}</time></>}
          {book.finishedOn && <> · Finished on <time>{book.finishedOn}</time></>}
        </p>
      </div>
      <div>
        <div className="work-description-header">
          <h4>Description</h4>
          {longDescription && (
            <button type="button" className="btn btn-sm btn-outline-secondary"
              aria-controls={descriptionId} aria-expanded={descriptionExpanded}
              onClick={onToggleDescription}>
              {descriptionExpanded ? 'Show less' : 'Read full description'}
            </button>
          )}
        </div>
        <p id={descriptionId} className={hasDescription ? '' : 'text-body-secondary'}>
          {hasDescription ? displayedDescription : 'No description available for this work.'}
        </p>
      </div>
    </section>
  )
}
