import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useData, useTracks } from '@/data/hooks'
import type { FocusItem } from '@/data/types'
import { uid } from '@/lib/utils'

/**
 * “<Track> track focus”: free label + text rows per track. In edit mode the rows are edited in
 * place (add, delete, reorder) and the panel can be hidden.
 */
export function FocusPanel({ trackId, editing, footer }: { trackId: string; editing: boolean; footer?: ReactNode }) {
  const { data, setRoadmap } = useData()
  const { get } = useTracks()
  const rows = data.roadmap.focus[trackId] ?? []
  const shown = data.roadmap.showFocus
  const track = get(trackId)

  const setRows = (fn: (rows: FocusItem[]) => FocusItem[]) => setRoadmap((r) => ({ ...r, focus: { ...r.focus, [trackId]: fn(r.focus[trackId] ?? []) } }))
  const setShown = (v: boolean) => setRoadmap((r) => ({ ...r, showFocus: v }))
  const patch = (id: string, p: Partial<FocusItem>) => setRows((rs) => rs.map((f) => (f.id === id ? { ...f, ...p } : f)))
  const move = (i: number, dir: -1 | 1) =>
    setRows((rs) => {
      const j = i + dir
      if (j < 0 || j >= rs.length) return rs
      const c = rs.slice()
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })

  if (!shown && !editing) return null
  if (!shown)
    return (
      <section className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-txt-secondary" aria-label="Focus panel (hidden)">
        Focus panel hidden
        <Button size="sm" variant="ghost" onClick={() => setShown(true)}>
          <Eye /> Show
        </Button>
      </section>
    )

  return (
    <section className="flex flex-col gap-4 rounded-lg bg-subtle p-5" aria-label="Track focus" data-focus-panel>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <span aria-hidden className="size-2 rounded-full" style={{ background: track.color }} />
          {track.label} track focus
        </h2>
        {editing && (
          <Button size="sm" variant="ghost" onClick={() => setShown(false)} title="Hide the focus panel">
            <EyeOff /> Hide
          </Button>
        )}
      </div>
      {rows.length === 0 && !editing && <p className="text-[13px] text-txt-secondary">Nothing here yet — add rows in Edit mode.</p>}
      {editing ? (
        <ul className="flex flex-col gap-3">
          {rows.map((f, i) => (
            <li key={f.id} className="flex flex-col gap-1.5 rounded-md bg-white p-2">
              <div className="flex items-center gap-1">
                <Input aria-label="Label" value={f.label} placeholder="Label (e.g. Books)" onChange={(e) => patch(f.id, { label: e.target.value })} className="h-7 flex-1 text-xs" />
                <Button variant="ghost" size="iconSm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="iconSm" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                <Button variant="ghost" size="iconSm" aria-label={`Delete ${f.label || 'row'}`} className="text-txt-secondary hover:text-danger" onClick={() => setRows((rs) => rs.filter((x) => x.id !== f.id))}>
                  <Trash2 />
                </Button>
              </div>
              <Input aria-label="Text" value={f.value} placeholder="What to focus on" onChange={(e) => patch(f.id, { value: e.target.value })} className="h-8 text-[13px] font-medium" />
            </li>
          ))}
          <li>
            <Button size="sm" variant="secondary" onClick={() => setRows((rs) => [...rs, { id: uid('focus-'), label: '', value: '' }])}>
              <Plus /> Add row
            </Button>
          </li>
        </ul>
      ) : (
        rows.map((f) => (
          <div key={f.id}>
            {f.label && <p className="text-xs text-txt-secondary">{f.label}</p>}
            <p className="text-[13px] font-medium">{f.value}</p>
          </div>
        ))
      )}
      {footer}
    </section>
  )
}
