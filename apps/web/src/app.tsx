import { useEffect, useState } from 'react'
import { TemplateDetail } from './components/template-detail'
import { TemplateStore } from './components/template-store'

function parseHash(): { view: 'store' } | { view: 'detail'; id: string } {
  const hash = window.location.hash
  const detailMatch = hash.match(/^#\/templates\/(.+)$/)
  if (detailMatch) return { view: 'detail', id: decodeURIComponent(detailMatch[1]) }
  return { view: 'store' }
}

export function App() {
  const [route, setRoute] = useState(parseHash)

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div className="min-h-screen" style={{ background: '#0B1020' }}>
      {route.view === 'store' ? <TemplateStore /> : <TemplateDetail templateId={route.id} />}
    </div>
  )
}
