import { useRef, useState, type ChangeEvent } from 'react'
import { format } from 'date-fns'
import { Check, Download, FilePlus2, LayoutTemplate, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast-context'
import { DEFAULT_FOCUS, DEFAULT_TRACKS, defaultMilestones } from '@/data/defaults'
import { useData } from '@/data/hooks'
import type { Milestone, RoadmapConfig, RoadmapTemplate } from '@/data/types'
import { exportRoadmap, parseRoadmapFile, snapshot } from '@/lib/roadmap'
import { pluralize, uid } from '@/lib/utils'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** A choice in “Start from”: built-in default, blank, or a saved template. */
type Source = { id: string; name: string; hint: string; build: () => Pick<RoadmapTemplate, 'tracks' | 'focus' | 'milestones'>; saved?: RoadmapTemplate }

/**
 * Templates and files: start from the default roadmap, a blank one or a saved template; save the
 * current roadmap as a template; export or import the roadmap alone as JSON. Every replacement has Undo.
 */
export function TemplatesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[600px]">{open && <TemplatesForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function TemplatesForm({ onDone }: { onDone: () => void }) {
  const { data, setRoadmap, setCollection, setProfile } = useData()
  const toast = useToast()
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const sources: Source[] = [
    { id: 'default', name: 'Default roadmap', hint: 'January → July 2027, four tracks', build: () => ({ tracks: clone(DEFAULT_TRACKS), focus: clone(DEFAULT_FOCUS), milestones: defaultMilestones() }) },
    { id: 'blank', name: 'Blank roadmap', hint: 'No milestones, keeps your tracks and focus', build: () => ({ tracks: clone(data.roadmap.tracks), focus: clone(data.roadmap.focus), milestones: [] }) },
    ...data.roadmap.templates.map((t) => ({
      id: t.id,
      name: t.name,
      hint: `${pluralize(t.milestones.length, 'milestone')} · ${pluralize(t.tracks.length, 'track')} · saved ${format(new Date(t.createdAt), 'MMM d, yyyy')}`,
      build: () => ({ tracks: clone(t.tracks), focus: clone(t.focus), milestones: snapshot(clone(t.milestones)) }),
      saved: t,
    })),
  ]

  /** Replaces milestones and roadmap settings, with Undo; the profile track follows if it disappears. */
  const replace = (milestones: Milestone[], patch: Partial<RoadmapConfig>, title: string) => {
    const before = { milestones: data.milestones, roadmap: data.roadmap, profile: data.profile }
    setCollection('milestones', milestones)
    setRoadmap((r) => ({ ...r, ...patch }))
    const tracks = patch.tracks ?? data.roadmap.tracks
    if (tracks.length && !tracks.some((t) => t.id === data.profile.track)) setProfile({ ...data.profile, track: tracks[0].id })
    toast({
      title,
      description: pluralize(milestones.length, 'milestone'),
      action: {
        label: 'Undo',
        onClick: () => {
          setCollection('milestones', before.milestones)
          setRoadmap(() => before.roadmap)
          setProfile(before.profile)
        },
      },
    })
    onDone()
  }

  const apply = (s: Source) => {
    const t = s.build()
    replace(t.milestones, { tracks: t.tracks, focus: t.focus, months: [] }, `Roadmap: ${s.name}`)
  }

  const save = () => {
    const n = name.trim()
    if (!n) return
    const t: RoadmapTemplate = { id: uid('tpl-'), name: n, createdAt: new Date().toISOString(), tracks: clone(data.roadmap.tracks), focus: clone(data.roadmap.focus), milestones: snapshot(clone(data.milestones)) }
    setRoadmap((r) => ({ ...r, templates: [...r.templates, t] }))
    setName('')
    toast({ title: 'Template saved', description: `${n} · ${pluralize(t.milestones.length, 'milestone')}` })
  }
  const deleteTemplate = (t: RoadmapTemplate) => {
    setRoadmap((r) => ({ ...r, templates: r.templates.filter((x) => x.id !== t.id) }))
    toast({ title: 'Template deleted', description: t.name, tone: 'error', action: { label: 'Undo', onClick: () => setRoadmap((r) => ({ ...r, templates: [...r.templates, t] })) } })
  }

  const download = () => {
    const blob = new Blob([exportRoadmap(data.milestones, data.roadmap)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `quant-prep-roadmap-${format(new Date(), 'yyyy-MM-dd')}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: 'Roadmap exported', description: a.download })
  }
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const res = parseRoadmapFile(await file.text(), data.profile)
    if (!res.ok) return setImportError(res.error)
    setImportError(null)
    replace(res.milestones, res.roadmap, `Roadmap imported from ${file.name}`)
  }

  return (
    <>
      <DialogHeader title="Templates" description="Start from a template, save yours, or move the roadmap between devices as a file." />
      <section className="flex flex-col gap-2" aria-label="Start from">
        <h3 className="text-[13px] font-semibold">Start from</h3>
        <ul className="flex flex-col gap-1.5">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-lg border border-border px-3 py-2.5">
              <div className="flex items-center gap-3">
                <LayoutTemplate className="size-4 shrink-0 text-txt-secondary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="truncate text-xs text-txt-secondary">{s.hint}</p>
                </div>
                {s.saved && (
                  <Button variant="ghost" size="iconSm" aria-label={`Delete template ${s.name}`} className="text-txt-secondary hover:text-danger" onClick={() => deleteTemplate(s.saved!)}>
                    <Trash2 />
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => setConfirm(confirm === s.id ? null : s.id)} aria-expanded={confirm === s.id}>
                  Use
                </Button>
              </div>
              {confirm === s.id && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-danger-soft px-3 py-2 text-xs text-ink">
                  Replaces your milestones, checks, tracks and focus (countdowns and templates stay). Undo is in the toast.
                  <Button size="sm" variant="dangerSolid" onClick={() => apply(s)}>
                    <Check /> Replace roadmap
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2" aria-label="Save as template">
        <h3 className="text-[13px] font-semibold">Save the current roadmap as a template</h3>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Input aria-label="Template name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Trader 2027 — my plan" className="flex-1" />
          <Button type="submit" variant="secondary" disabled={!name.trim()}>
            <FilePlus2 /> Save template
          </Button>
        </form>
      </section>
      <section className="flex flex-col gap-2" aria-label="Roadmap file">
        <h3 className="text-[13px] font-semibold">Roadmap file</h3>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={download}>
            <Download /> Export roadmap
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload /> Import roadmap
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} data-roadmap-file />
        </div>
        <p className="text-xs text-txt-secondary">Milestones, tracks, focus, countdowns and months only — the full backup stays in Settings. Importing replaces the roadmap (Undo in the toast).</p>
        {importError && <p className="text-xs text-danger">{importError}</p>}
      </section>
    </>
  )
}
