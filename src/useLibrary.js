import { useEffect, useRef, useState } from 'react'
import { createLibrarySession, initialLibraryState } from './librarySession'

export function useLibrary() {
  const [state, setState] = useState(initialLibraryState)
  const session = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    session.current = createLibrarySession(setState)
    session.current.load(controller.signal)
    return () => {
      controller.abort()
      session.current = null
    }
  }, [])

  return {
    ...state,
    save: async (...args) => session.current?.save(...args) ?? false,
    saveMappings: async mappings => session.current?.saveMappings(mappings) ?? false,
  }
}
