import { useEffect, useMemo, useState } from 'react'
import { issueOfHeadline, issuesOf } from './issues'
import { useStore } from '../store'
import type { Breaking } from '../components/Sealed'

export interface Desk { reviewedAt?: string; links: Record<string, { card: string }> }
// one fetch each for the whole app: home and the flow tab read the same headlines and the same desk
let headlines: Promise<Breaking[]> | null = null
let desk: Promise<Desk> | null = null
const getHeadlines = () => (headlines ??= fetch('/api/breaking').then(r => (r.ok ? r.json() : { items: [] })).then(j => j.items ?? []).catch(() => []))
const getDesk = () => (desk ??= fetch('/breaking/review.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(j => (j?.links ? j : { links: {} })).catch(() => ({ links: {} })))

/** The real week of issues, today's headlines, and which issue each headline continues (the desk's word first). */
export function useFlow() {
  const { archive } = useStore()
  const days = useMemo(() => [...new Set(archive.map(x => x.date))].sort().slice(-7), [archive])
  const issues = useMemo(() => issuesOf(archive, days), [archive, days])
  const [news, setNews] = useState<Breaking[]>([])
  const [review, setReview] = useState<Desk>({ links: {} })
  useEffect(() => { let on = true; void getHeadlines().then(x => on && setNews(x)); void getDesk().then(x => on && setReview(x)); return () => { on = false } }, [])
  const checked = useMemo(() => news.map((b): Breaking => {
    const v = review.links[b.title]
    if (!v) return { ...b, desk: 'auto', issue: issueOfHeadline(b.title, issues)?.id }
    return { ...b, desk: 'ok', issue: v.card ? issues.find(i => i.items.some(x => x.card.id === v.card))?.id : undefined }
  }), [news, review, issues])
  const linked = useMemo(() => { const m = new Map<string, Breaking[]>(); for (const b of checked) if (b.issue) m.set(b.issue, [...(m.get(b.issue) ?? []), b]); return m }, [checked])
  return { days, issues, checked, linked, desk: review }
}

// what was already on screen last time: a headline newer than this lights once
const SEEN = 'newsdeck:breaking-seen'
export const seenUntil = () => { try { return Number(localStorage.getItem(SEEN)) || 0 } catch { return 0 } }
export const markSeen = (at: number) => { try { if (at > seenUntil()) localStorage.setItem(SEEN, String(at)) } catch { /* private mode */ } }
