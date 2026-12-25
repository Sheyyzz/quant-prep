import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast-context'
import { SUBJECT_PALETTE } from '@/data/defaults'
import { useData } from '@/data/hooks'
import type { RoadmapTrack } from '@/data/types'
import { cn, pluralize, uid } from '@/lib/utils'

/** What happens to the milestones of a deleted track that belong to no other track. */
type Orphans = 'all' | 'delete'

/**
 * Add, rename, recolour, reorder and delete roadmap tracks. Changes apply on Save; a deleted
 * track's milestones that only belonged to it become “all tracks” or are deleted (your choice).
 */
export function TracksDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">{open && <TracksForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function TracksForm({ onDone }: { onDone: () => void }) {
  const { data, setRoadmap, setCollection, setProfile } = useData()
  const toast = useToast()
  const [draft, setDraft] = useState<RoadmapTrack[]>(() => data.roadmap.tracks.map((t) => ({ ...t })))
  const [removed, setRemoved] = useState<Record<string, Orphans>>({})
  const kept = draft.filter((t) => !(t.id in removed))
  const onlyIn = (id: string) => data.milestones.filter((m) => m.tracks.length === 1 && m.tracks[0] === id).length
  const valid = kept.length > 0 && kept.every((t) => t.label.trim())

  const patch = (id: string, p: Partial<RoadmapTrack>) => setDraft((d) => d.map((t) => (t.id === id ? { ...t, ...p } : t)))
  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const j = i + dir
      if (j < 0 || j >= d.length) return d
      const c = d.slice()
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })
  const add = () => {
    const used = new Set(draft.map((t) => t.color))
    const color = SUBJECT_PALETTE.find((c) => !used.has(c)) ?? SUBJECT_PALETTE[draft.length % SUBJECT_PALETTE.length]
    setDraft((d) => [...d, { id: uid('track-'), label: '', color }])
  }

  const save = () => {
    if (!valid) return
    const before = { roadmap: data.roadmap, milestones: data.milestones, profile: data.profile }
    const gone = new Set(Object.keys(removed))
    const tracks = kept.map((t) => ({ ...t, label: t.label.trim() }))
    // Milestones: drop deleted track ids; the ones left without a track follow the chosen option.
    const milestones = data.milestones.flatMap((m) => {
      const hit = m.tracks.filter((t) => gone.has(t))
      if (!hit.length) return [m]
      const rest = m.tracks.filter((t) => !gone.has(t))
      if (rest.length) return [{ ...m, tracks: rest }]
      return removed[hit[0]] === 'delete' ? [] : [{ ...m, tracks: [] }]
    })
    setRoadmap((r) => ({ ...r, tracks, focus: Object.fromEntries(Object.entries(r.focus).filter(([k]) => !gone.has(k))) }))
    if (gone.size) setCollection('milestones', milestones)
    if (gone.has(data.profile.track) || !tracks.some((t) => t.id === data.profile.track)) setProfile({ ...data.profile, track: tracks[0].id })
    toast({
      title: 'Tracks saved',
      description: pluralize(tracks.length, 'track'),
      action: gone.size
        ? {
            label: 'Undo',
            onClick: () => {
              setRoadmap(() => before.roadmap)
              setCollection('milestones', before.milestones)
              setProfile(before.profile)
            },
          }
        : undefined,
    })
    onDone()
  }

  return (
    <>
      <DialogHeader title="Tracks" description="Rename, recolour, reorder, add or delete the tracks the roadmap filters by." />
      <ul className="flex flex-col gap-2" aria-label="Tracks">
        {draft.map((t, i) => {
          const del = removed[t.id]
          const orphans = onlyIn(t.id)
          return (
            <li key={t.id} className={cn('flex flex-col gap-2 rounded-lg border border-border p-2', del && 'bg-subtle')}>
              <div className="flex items-center gap-2">
                <label className="relative size-7 shrink-0 cursor-pointer overflow-hidden rounded-full border border-border" title="Colour" style={{ background: t.color }}>
                  <span className="sr-only">Colour of {t.label || 'new track'}</span>
                  <input type="color" value={t.color} disabled={!!del} onChange={(e) => patch(t.id, { color: e.target.value.toUpperCase() })} className="absolute inset-0 cursor-pointer opacity-0" />
                </label>
                <Input
                  aria-label="Track name"
                  value={t.label}
                  disabled={!!del}
                  autoFocus={!t.label}
                  placeholder="e.g. Quant researcher (PhD)"
                  aria-invalid={!del && !t.label.trim()}
                  onChange={(e) => patch(t.id, { label: e.target.value })}
                  className={cn('h-8 flex-1', del && 'line-through')}
                />
                <Button variant="ghost" size="iconSm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="iconSm" aria-label="Move down" disabled={i === draft.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                {del ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRemoved((r) => {
                        const c = { ...r }
                        delete c[t.id]
                        return c
                      })
                    }
                  >
                    Keep
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="iconSm"
                    aria-label={`Delete ${t.label || 'track'}`}
                    className="text-txt-secondary hover:text-danger"
                    disabled={kept.length <= 1}
                    onClick={() => setRemoved((r) => ({ ...r, [t.id]: 'all' }))}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
              {del && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-9 text-xs text-txt-secondary">
                  <span>Will be deleted.{orphans ? ` ${pluralize(orphans, 'milestone')} only in this track:` : ''}</span>
                  {orphans > 0 &&
                    (['all', 'delete'] as const).map((o) => (
                      <label key={o} className="flex items-center gap-1.5">
                        <input type="radio" name={`orphans-${t.id}`} checked={del === o} onChange={() => setRemoved((r) => ({ ...r, [t.id]: o }))} />
                        {o === 'all' ? 'move to all tracks' : 'delete them'}
                      </label>
                    ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <Button variant="secondary" className="self-start" onClick={add}>
        <Plus /> Add track
      </Button>
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button onClick={save} disabled={!valid}>
          <Check /> Save tracks
        </Button>
      </DialogFooter>
    </>
  )
}
