import { useEffect, useState } from 'react'

interface TemplateItem {
  id: string
  name: string
  slug: string
  category: string
  description: string | null
  status: string
  version: string
  pricing: { mode: string; price?: number }
  stats: { uses: number; rating: number } | null
  createdAt: string
}

export const CATEGORY_LABELS: Record<string, string> = {
  video: '🎬 视频',
  design: '🎨 设计',
  code: '💻 代码',
  ops: '⚙️ 运营',
  research: '🔬 研究',
  marketing: '📣 营销',
  other: '📦 其他',
}

export function PricingTag({ pricing }: { pricing: TemplateItem['pricing'] }) {
  if (pricing.mode === 'free') return <span style={{ color: '#4ADEDE' }}>免费</span>
  if (pricing.mode === 'credits')
    return <span style={{ color: '#4ADEDE' }}>{pricing.price} 积分</span>
  return <span style={{ color: '#7B5CFF' }}>订阅</span>
}

export function TemplateStore() {
  const [templates, setTemplates] = useState<TemplateItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/templates')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data) => setTemplates(data.items ?? []))
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: 36, color: '#4ADEDE', margin: 0 }}>模板市场</h1>
        <p style={{ color: '#8899BB', fontSize: 16 }}>
          像剪映「剪同款」一样，一键复用精品 Agent 管线模板
        </p>
      </header>

      {loading && <p style={{ color: '#8899BB' }}>加载中…</p>}
      {error && <p style={{ color: '#FF6B6B' }}>加载失败：{error}</p>}

      {!loading && !error && (
        <>
          {templates.length === 0 && (
            <div
              style={{
                border: '1px dashed #2A3A5C',
                borderRadius: 12,
                padding: '3rem',
                textAlign: 'center',
                color: '#8899BB',
              }}
            >
              <p style={{ fontSize: 20, marginBottom: '0.5rem' }}>还没有上架模板</p>
              <p>创建第一个模板，走通「草稿 → 审核 → 上架」流程后就会显示在这里</p>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '1rem',
            }}
          >
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  window.location.hash = `#/templates/${t.id}`
                }}
                style={{
                  background: '#1A1A3E',
                  borderRadius: 12,
                  padding: '1.25rem',
                  border: '1px solid #2A3A5C',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s, transform 0.2s',
                  textAlign: 'left',
                  color: 'inherit',
                  fontFamily: 'inherit',
                }}
                onMouseEnter={(e) => {
                  ;(e.currentTarget as HTMLElement).style.borderColor = '#4ADEDE'
                  ;(e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'
                }}
                onMouseLeave={(e) => {
                  ;(e.currentTarget as HTMLElement).style.borderColor = '#2A3A5C'
                  ;(e.currentTarget as HTMLElement).style.transform = 'translateY(0)'
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ fontSize: 13, color: '#7B5CFF' }}>
                    {CATEGORY_LABELS[t.category] ?? t.category}
                  </span>
                  <span style={{ fontSize: 12, color: '#4ADEDE' }}>v{t.version}</span>
                </div>

                <h2 style={{ fontSize: 18, margin: '0.75rem 0 0.25rem', color: '#FFFFFF' }}>
                  {t.name}
                </h2>
                <p style={{ fontSize: 13, color: '#8899BB', margin: '0 0 1rem', minHeight: 40 }}>
                  {t.description ?? '暂无描述'}
                </p>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid #2A3A5C',
                    paddingTop: '0.75rem',
                  }}
                >
                  <PricingTag pricing={t.pricing} />
                  <span style={{ fontSize: 12, color: '#8899BB' }}>
                    {t.stats?.uses ?? 0} 次使用 · ⭐ {(t.stats?.rating ?? 0).toFixed(1)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
