import { useEffect } from 'react'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · INDUSTRAX` : 'INDUSTRAX — Industrial Gas Monitoring & Safety'
    return () => {
      document.title = previous
    }
  }, [title])
}
