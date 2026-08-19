import { useEffect, useState } from 'react'
import { CATEGORY_LABELS, PricingTag } from './template-store'

interface TemplateInput {
  key: string
  label: string
  type: 'string' | 'number' | 'boolean' | 'enum'
  options?: string[]
  min?: number
  max?: number
  default?: unknown
  required?: boolean
}

interface GraphNode {
  id: string
  agent: string
  input?: unknown
  approval?: boolean
}

interface TemplateDetailData {
  id: string
  name: string
  slug: string
  category: string
  description: string | null
  authorId: string
  status: string
  version: string
  inputs: TemplateInput[]
  graph: { nodes: GraphNode[] }
  pricing: { mode: string; price?: number }
  stats: { uses: number; rating: number; reviews: number } | null
  rejectReason: string | null
  createdAt: string
  updatedAt: string
}

interface ReviewItem {
  id: string
  authorId: string
  rating: number
  comment: string | null
  createdAt: string
}

const STATUS_LABELS: Record<string, { text: string; color: string }> = {
  draft: { text: '草稿', color: '#8899BB' },
  pending_review: { text: '审核中', color: '#FFB020' },
  published: { text: '已上架', color: '#4ADE80' },
  deprecated: { text: '已废弃', color: '#8899BB' },
  rejected: { text: '已驳回', color: '#FF6B6B' },
  unpublished: { text: '已下架', color: '#8899BB' },
}

function Stars({ rating }: { rating: number }) {
  const filled = Math.round(rating)
  return (
    <span style={{ color: '#FFB020' }}>
      {'★'.repeat(filled)}
      {'☆'.repeat(5 - filled)}
    </span>
  )
}

export function TemplateDetail({ templateId }: { templateId: string }) {
  const [tpl, setTpl] = useState<TemplateDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [inputs, setInputs] = useState<Record<string, unknown>>({})
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [reviewRating, setReviewRating] = useState(0)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewHint, setReviewHint] = useState<string | null>(null)
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/templates/${templateId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data: TemplateDetailData) => {
        setTpl(data)
        const defaults: Record<string, unknown> = {}
        for (const input of data.inputs) {
          if (input.default !== undefined) defaults[input.key] = input.default
        }
        setInputs(defaults)
      })
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'))
      .finally(() => setLoading(false))
  }, [templateId])

  useEffect(() => {
    fetch(`/api/templates/${templateId}/reviews`)
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items: ReviewItem[] }) => setReviews(data.items))
      .catch(() => setReviews([]))
  }, [templateId])

  const submitReview = () => {
    if (reviewRating < 1) {
      setReviewHint('请选择评分')
      return
    }
    setReviewSubmitting(true)
    setReviewHint(null)
    fetch(`/api/templates/${templateId}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: reviewRating, comment: reviewComment || undefined }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then(() => {
        setReviewRating(0)
        setReviewComment('')
        setReviewHint('评价已提交 ✓')
        return fetch(`/api/templates/${templateId}/reviews`)
      })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items: ReviewItem[] }) => setReviews(data.items))
      .catch((e) => setReviewHint(`提交失败：${e instanceof Error ? e.message : '未知错误'}`))
      .finally(() => setReviewSubmitting(false))
  }

  if (loading) return <p style={{ color: '#8899BB', padding: '2rem' }}>加载中…</p>
  if (error) return <p style={{ color: '#FF6B6B', padding: '2rem' }}>加载失败：{error}</p>
  if (!tpl) return <p style={{ color: '#8899BB', padding: '2rem' }}>模板不存在</p>

  const statusMeta = STATUS_LABELS[tpl.status] ?? { text: tpl.status, color: '#8899BB' }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <button
        type="button"
        onClick={() => {
          window.location.hash = '#/'
        }}
        style={{
          background: 'none',
          border: 'none',
          color: '#4ADEDE',
          textDecoration: 'none',
          fontSize: 14,
          cursor: 'pointer',
          padding: 0,
        }}
      >
        ← 返回市场
      </button>

      {/* 头部 */}
      <header style={{ margin: '1rem 0 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: '#7B5CFF' }}>
            {CATEGORY_LABELS[tpl.category] ?? tpl.category}
          </span>
          <span style={{ fontSize: 12, color: '#4ADEDE' }}>v{tpl.version}</span>
          <span
            style={{
              fontSize: 12,
              padding: '2px 10px',
              borderRadius: 999,
              background: `${statusMeta.color}22`,
              color: statusMeta.color,
            }}
          >
            {statusMeta.text}
          </span>
        </div>
        <h1 style={{ fontSize: 32, color: '#FFFFFF', margin: '0.5rem 0 0.25rem' }}>{tpl.name}</h1>
        <p style={{ color: '#8899BB', fontSize: 15, margin: 0 }}>{tpl.description ?? '暂无描述'}</p>
        {tpl.status === 'rejected' && tpl.rejectReason && (
          <p style={{ color: '#FF6B6B', fontSize: 13, marginTop: '0.5rem' }}>
            驳回原因：{tpl.rejectReason}
          </p>
        )}
      </header>

      {/* 定价 + 统计 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#1A1A3E',
          border: '1px solid #2A3A5C',
          borderRadius: 12,
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
        }}
      >
        <PricingTag pricing={tpl.pricing} />
        <span style={{ fontSize: 13, color: '#8899BB' }}>
          {tpl.stats?.uses ?? 0} 次使用 · <Stars rating={tpl.stats?.rating ?? 0} />{' '}
          {(tpl.stats?.rating ?? 0).toFixed(1)} · {tpl.stats?.reviews ?? 0} 条评价
        </span>
      </div>

      {/* 参数表单 */}
      <section style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: 20, color: '#FFFFFF', marginBottom: '1rem' }}>模板参数</h2>
        {tpl.inputs.length === 0 ? (
          <p style={{ color: '#8899BB' }}>该模板无需参数</p>
        ) : (
          <div
            style={{
              background: '#1A1A3E',
              border: '1px solid #2A3A5C',
              borderRadius: 12,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            {tpl.inputs.map((input) => (
              <div key={input.key}>
                <label
                  htmlFor={`input-${input.key}`}
                  style={{
                    color: '#FFFFFF',
                    fontSize: 14,
                    display: 'block',
                    marginBottom: '0.4rem',
                  }}
                >
                  {input.label}
                  {input.required && <span style={{ color: '#FF6B6B' }}> *</span>}
                </label>
                {input.type === 'boolean' ? (
                  <input
                    id={`input-${input.key}`}
                    type="checkbox"
                    checked={Boolean(inputs[input.key])}
                    onChange={(e) => setInputs({ ...inputs, [input.key]: e.target.checked })}
                  />
                ) : input.type === 'enum' ? (
                  <select
                    id={`input-${input.key}`}
                    value={String(inputs[input.key] ?? '')}
                    onChange={(e) => setInputs({ ...inputs, [input.key]: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="">请选择</option>
                    {(input.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : input.type === 'number' ? (
                  <input
                    id={`input-${input.key}`}
                    type="number"
                    min={input.min}
                    max={input.max}
                    value={String(inputs[input.key] ?? '')}
                    onChange={(e) =>
                      setInputs({
                        ...inputs,
                        [input.key]: e.target.value === '' ? '' : Number(e.target.value),
                      })
                    }
                    style={inputStyle}
                  />
                ) : (
                  <input
                    id={`input-${input.key}`}
                    type="text"
                    value={String(inputs[input.key] ?? '')}
                    onChange={(e) => setInputs({ ...inputs, [input.key]: e.target.value })}
                    style={inputStyle}
                  />
                )}
              </div>
            ))}
            <button
              type="button"
              disabled
              title="M3 版本将支持一键运行"
              style={{
                marginTop: '0.5rem',
                padding: '0.75rem 1rem',
                borderRadius: 8,
                border: 'none',
                background: '#2A3A5C',
                color: '#8899BB',
                fontSize: 15,
                cursor: 'not-allowed',
              }}
            >
              运行模板（即将上线）
            </button>
          </div>
        )}
      </section>

      {/* 管线预览 */}
      <section style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: 20, color: '#FFFFFF', marginBottom: '1rem' }}>管线预览</h2>
        <div
          style={{
            background: '#1A1A3E',
            border: '1px solid #2A3A5C',
            borderRadius: 12,
            padding: '1.25rem',
          }}
        >
          {tpl.graph.nodes.map((node, idx) => (
            <div key={node.id}>
              {idx > 0 && (
                <div style={{ color: '#4ADEDE', margin: '0.25rem 0', fontSize: 14 }}>↓</div>
              )}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem 0.75rem',
                  background: '#0B1020',
                  borderRadius: 8,
                }}
              >
                <span style={{ color: '#4ADEDE', fontSize: 13, fontFamily: 'monospace' }}>
                  {node.id}
                </span>
                <span style={{ color: '#FFFFFF', fontSize: 14 }}>{node.agent}</span>
                {node.approval && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: '1px 8px',
                      borderRadius: 999,
                      background: '#FFB02022',
                      color: '#FFB020',
                    }}
                  >
                    审批节点
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 评价 */}
      <section style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: 20, color: '#FFFFFF', marginBottom: '1rem' }}>
          评价（{reviews.length}）
        </h2>

        {/* 提交表单 */}
        <div
          style={{
            background: '#1A1A3E',
            border: '1px solid #2A3A5C',
            borderRadius: 12,
            padding: '1.25rem',
            marginBottom: '1rem',
          }}
        >
          <div style={{ marginBottom: '0.75rem' }}>
            <span style={{ color: '#FFFFFF', fontSize: 14, marginRight: '0.75rem' }}>
              我的评分：
            </span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setReviewRating(n)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: 22,
                  cursor: 'pointer',
                  color: n <= reviewRating ? '#FFB020' : '#4A4A6A',
                  padding: '0 2px',
                }}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            placeholder="分享你的使用体验（可选）"
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            rows={3}
            style={{ ...inputStyle, width: '100%', resize: 'vertical', marginBottom: '0.75rem' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={submitReview}
              disabled={reviewSubmitting}
              style={{
                padding: '0.6rem 1.25rem',
                borderRadius: 8,
                border: 'none',
                background: '#4ADEDE',
                color: '#0B1020',
                fontSize: 14,
                fontWeight: 600,
                cursor: reviewSubmitting ? 'not-allowed' : 'pointer',
              }}
            >
              {reviewSubmitting ? '提交中…' : '提交评价'}
            </button>
            {reviewHint && (
              <span
                style={{ color: reviewHint.includes('✓') ? '#4ADE80' : '#FF6B6B', fontSize: 13 }}
              >
                {reviewHint}
              </span>
            )}
          </div>
        </div>

        {/* 评价列表 */}
        {reviews.length === 0 ? (
          <p style={{ color: '#8899BB' }}>还没有评价，来抢沙发～</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {reviews.map((r) => (
              <div
                key={r.id}
                style={{
                  background: '#1A1A3E',
                  border: '1px solid #2A3A5C',
                  borderRadius: 12,
                  padding: '1rem 1.25rem',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ color: '#4ADEDE', fontSize: 13 }}>{r.authorId}</span>
                  <span style={{ fontSize: 12, color: '#8899BB' }}>
                    {new Date(r.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
                <div style={{ margin: '0.25rem 0' }}>
                  <Stars rating={r.rating} />
                </div>
                <p style={{ color: '#D0D6E8', fontSize: 14, margin: 0 }}>
                  {r.comment ?? '无评价内容'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.6rem 0.75rem',
  borderRadius: 8,
  border: '1px solid #2A3A5C',
  background: '#0B1020',
  color: '#FFFFFF',
  fontSize: 14,
  boxSizing: 'border-box',
}
