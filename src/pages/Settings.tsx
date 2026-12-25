import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Check, Cloud, Download, FileJson, Pencil, Plus, RotateCcw, ShieldCheck, Trash2, Upload, X } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { SubjectTag } from '@/components/SubjectChip'
import { subjectColors } from '@/lib/colors'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { SUBJECT_PALETTE } from '@/data/defaults'
import { useData } from '@/data/hooks'
import { TRACK_LABEL, TRACKS, type AppData, type Profile, type Subject } from '@/data/types'
import { validateAppData } from '@/data/validate'
import { isISODate } from '@/lib/dates'
import { cn, initials, uid } from '@/lib/utils'
import { PageHeader } from '@/components/PageHeader'

export default function SettingsPage() {
  const { data } = useData()
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" subtitle="Profile, subjects and your data" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Remount when the stored profile changes (e.g. after an import). */}
          <ProfileCard key={JSON.stringify(data.profile)} />
          <SubjectsCard />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <DataCard />
          <DangerZone />
          <p className="text-center text-xs text-txt-tertiary">Quant Prep v0.1 · data schema v1</p>
        </div>
      </div>
    </div>
  )
}

function SectionTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h2 className="text-2xl font-medium tracking-[-0.5px]">{title}</h2>
      <p className="mt-1 text-xs text-txt-secondary">{hint}</p>
    </div>
  )
}

function ProfileCard() {
  const { data, setProfile } = useData()
  const toast = useToast()
  const [form, setForm] = useState<Profile>(data.profile)
  const [weekly, setWeekly] = useState(String(data.profile.weeklyGoalHours ?? ''))
  const dirty = JSON.stringify({ ...form, weeklyGoalHours: Number(weekly) || undefined }) !== JSON.stringify(data.profile)
  const set = (patch: Partial<Profile>) => setForm((f) => ({ ...f, ...patch }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !isISODate(form.targetDate)) return
    const hours = Number(weekly)
    setProfile({
      ...form,
      name: form.name.trim(),
      school: form.school?.trim() || undefined,
      goal: form.goal?.trim() || undefined,
      weeklyGoalHours: hours > 0 ? hours : undefined,
    })
    toast({ title: 'Profile saved' })
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <SectionTitle title="Profile" hint="Shown on the dashboard. Your track filters the roadmap." />
        <div className="flex items-center gap-4">
          <div className="grid size-[72px] place-items-center rounded-full bg-royal-50 text-2xl font-medium text-royal">
            {initials(form.name || '?')}
          </div>
          <div>
            <p className="text-lg font-medium">{form.name || 'Your name'}</p>
            <Badge tone="soft">{TRACK_LABEL[form.track]} track</Badge>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Full name" htmlFor="p-name" error={!form.name.trim() ? 'Required' : undefined}>
            <Input id="p-name" value={form.name} aria-invalid={!form.name.trim()} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="School" htmlFor="p-school">
            <Input id="p-school" value={form.school ?? ''} onChange={(e) => set({ school: e.target.value })} />
          </Field>
        </div>
        <Field label="Target (shown on dashboard)" htmlFor="p-goal">
          <Input id="p-goal" value={form.goal ?? ''} placeholder="Quant Trader internship, summer 2028" onChange={(e) => set({ goal: e.target.value })} />
        </Field>
        <Field label="Target track">
          <Segmented
            ariaLabel="Target track"
            className="max-w-full self-start overflow-x-auto bg-subtle"
            value={form.track}
            onChange={(track) => set({ track })}
            options={TRACKS.map((t) => ({ value: t, label: TRACK_LABEL[t] }))}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Applications open" htmlFor="p-date">
            <Input id="p-date" type="date" value={form.targetDate} onChange={(e) => set({ targetDate: e.target.value })} />
          </Field>
          <Field label="Weekly goal (hours)" htmlFor="p-weekly">
            <Input id="p-weekly" type="number" min={1} max={100} value={weekly} onChange={(e) => setWeekly(e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            disabled={!dirty}
            onClick={() => {
              setForm(data.profile)
              setWeekly(String(data.profile.weeklyGoalHours ?? ''))
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={!dirty || !form.name.trim()}>
            <Check /> Save changes
          </Button>
        </div>
      </form>
    </Card>
  )
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-1.5">
      {SUBJECT_PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c.toLowerCase()}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn('size-6 rounded-full ring-offset-2 transition', value.toLowerCase() === c.toLowerCase() && 'ring-2 ring-ink')}
          style={{ background: subjectColors(c).gradient }}
        />
      ))}
      <label
        className={cn(
          'relative size-6 cursor-pointer overflow-hidden rounded-full border border-border ring-offset-2 transition',
          !SUBJECT_PALETTE.some((c) => c.toLowerCase() === value.toLowerCase()) && 'ring-2 ring-ink',
        )}
        title="Custom color"
        style={{ background: 'conic-gradient(#e5484d, #e58a00, #0f9f6e, #0e8fd6, #7c3aed, #e5484d)' }}
      >
        <span className="sr-only">Custom color</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
    </div>
  )
}

function SubjectsCard() {
  const { data, upsert, remove } = useData()
  const toast = useToast()
  const [editId, setEditId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Subject>({ id: '', name: '', color: SUBJECT_PALETTE[0] })
  const [deleting, setDeleting] = useState<Subject | null>(null)

  const usage = (id: string) =>
    data.sessions.filter((s) => s.subjectId === id).length +
    data.tasks.filter((t) => t.subjectId === id).length

  const startNew = () => {
    setEditId('new')
    setDraft({ id: uid('sub-'), name: '', color: SUBJECT_PALETTE[data.subjects.length % SUBJECT_PALETTE.length] })
  }
  const save = () => {
    if (!draft.name.trim()) return
    upsert('subjects', { ...draft, name: draft.name.trim() })
    toast({ title: editId === 'new' ? 'Subject added' : 'Subject updated', description: draft.name.trim() })
    setEditId(null)
  }

  const editor = (
    <div className="flex flex-col gap-3 rounded-2xl border border-royal-200 bg-royal-50/50 p-4">
      <Input
        autoFocus
        aria-label="Subject name"
        value={draft.name}
        placeholder="e.g. Linear algebra"
        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            save()
          } else if (e.key === 'Escape') setEditId(null)
        }}
        className="bg-white"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <ColorPicker value={draft.color} onChange={(color) => setDraft((d) => ({ ...d, color }))} />
          <SubjectTag subject={{ name: draft.name.trim() || 'Preview', color: draft.color }} />
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setEditId(null)}>
            <X /> Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={!draft.name.trim()}>
            <Check /> Save
          </Button>
        </div>
      </div>
    </div>
  )

  return (
    <Card id="subjects" className="flex scroll-mt-6 flex-col gap-4">
      <SectionTitle title="Subjects" hint="Used by calendar sessions and tasks." />
      <ul className="flex flex-col gap-2">
        {data.subjects.map((s) =>
          editId === s.id ? (
            <li key={s.id}>{editor}</li>
          ) : (
            <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-border px-4 py-2.5">
              <span className="flex min-w-0 flex-1">
                <SubjectTag subject={s} />
              </span>
              <span className="hidden text-xs text-txt-tertiary sm:inline">{usage(s.id)} items</span>
              <Button
                variant="ghost"
                size="iconSm"
                aria-label={`Edit ${s.name}`}
                onClick={() => {
                  setEditId(s.id)
                  setDraft(s)
                }}
              >
                <Pencil />
              </Button>
              <Button variant="ghost" size="iconSm" aria-label={`Delete ${s.name}`} className="text-txt-secondary hover:text-danger" onClick={() => setDeleting(s)}>
                <Trash2 />
              </Button>
            </li>
          ),
        )}
        {editId === 'new' && <li>{editor}</li>}
      </ul>
      {editId !== 'new' && (
        <Button variant="secondary" className="self-start" onClick={startNew}>
          <Plus /> Add subject
        </Button>
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name ?? ''}”?`}
        description={
          deleting && usage(deleting.id)
            ? `${usage(deleting.id)} sessions or tasks use it — they will show as “No subject”.`
            : 'This subject isn’t used anywhere yet.'
        }
        confirmLabel="Delete subject"
        onConfirm={() => {
          if (!deleting) return
          remove('subjects', deleting.id)
          toast({ title: 'Subject deleted', tone: 'error' })
        }}
      />
    </Card>
  )
}

function DataCard() {
  const { data, exportJSON, replaceAll } = useData()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ name: string; data: AppData } | null>(null)
  const [drag, setDrag] = useState(false)
  const size = new Blob([exportJSON()]).size

  const doExport = () => {
    const name = `quant-prep-backup-${format(new Date(), 'yyyy-MM-dd')}.json`
    const url = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: 'Backup exported', description: name, tone: 'info' })
  }

  const readFile = async (file: File) => {
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File is larger than 10 MB.')
      const parsed = JSON.parse(await file.text())
      const res = validateAppData(parsed)
      if (!res.ok) throw new Error(res.error)
      setPending({ name: file.name, data: res.data })
    } catch (err) {
      const msg = err instanceof SyntaxError ? 'File is not valid JSON.' : (err as Error).message
      toast({ title: 'Import failed', description: `Not a Quant Prep backup: ${msg}`, tone: 'error', duration: 7000 })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files[0]
    if (f) void readFile(f)
  }

  const counts = (d: AppData) =>
    `${d.sessions.length} sessions · ${d.tasks.length} tasks · ${d.drills.length} runs`

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle title="Your data" hint="Everything is stored locally in this browser. Export regularly to keep a backup." />
      <div className="flex items-center gap-3 rounded-2xl bg-royal-50 p-4">
        <ShieldCheck className="size-5 shrink-0 text-royal" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Storage: Local (browser)</p>
          <p className="truncate text-xs text-txt-secondary">
            {counts(data)} · {Math.max(1, Math.round(size / 1024))} KB
          </p>
        </div>
        <Badge tone="success">Active</Badge>
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-border p-4 opacity-80">
        <Cloud className="size-5 shrink-0 text-txt-secondary" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium text-txt-secondary">Cloud sync (Supabase)</p>
          <p className="text-xs text-txt-tertiary">Sync across devices — planned</p>
        </div>
        <Badge tone="neutral">Coming soon</Badge>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Button variant="dark" onClick={doExport}>
          <Download /> Export JSON
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload /> Import JSON
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Import JSON backup"
        onChange={(e) => e.target.files?.[0] && void readFile(e.target.files[0])}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors',
          drag ? 'border-royal bg-royal-50' : 'border-border hover:bg-subtle',
        )}
      >
        <FileJson className="size-6 text-txt-secondary" />
        <span className="text-[13px] font-medium">Drop a quant-prep-backup.json here</span>
        <span className="text-xs text-txt-tertiary">Import replaces current data after confirmation</span>
      </button>
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title="Replace all data?"
        tone="primary"
        confirmLabel="Import & replace"
        description="Importing this backup will overwrite everything currently stored in this browser."
        onConfirm={() => {
          if (!pending) return
          replaceAll(pending.data)
          toast({ title: 'Backup imported', description: counts(pending.data) })
        }}
      >
        {pending && (
          <>
            <div className="flex items-center gap-3 rounded-2xl bg-subtle p-3">
              <FileJson className="size-5 shrink-0 text-txt-secondary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{pending.name}</p>
                <p className="truncate text-xs text-txt-secondary">Schema v1 · {counts(pending.data)}</p>
              </div>
              <Badge tone="success">Valid</Badge>
            </div>
            <button type="button" onClick={doExport} className="flex items-center gap-1.5 self-start text-xs text-royal hover:underline">
              <Download className="size-3.5" /> Tip: export your current data first
            </button>
          </>
        )}
      </ConfirmDialog>
    </Card>
  )
}

function DangerZone() {
  const { loadDemo, resetAll } = useData()
  const toast = useToast()
  const [confirmDemo, setConfirmDemo] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <Card className="flex flex-col gap-4 border border-danger/20">
      <h2 className="text-2xl font-medium tracking-[-0.5px]">Danger zone</h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Load demo data</p>
          <p className="text-xs text-txt-secondary">Replace everything with sample sessions, tasks and scores.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setConfirmDemo(true)}>
          <RotateCcw /> Load demo
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Reset all data</p>
          <p className="text-xs text-txt-secondary">Delete every session, task and score. This cannot be undone.</p>
        </div>
        <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
          <Trash2 /> Reset
        </Button>
      </div>
      <ConfirmDialog
        open={confirmDemo}
        onOpenChange={setConfirmDemo}
        title="Load demo data?"
        description="Your current sessions, tasks and scores will be replaced by sample data. Your profile is kept."
        confirmLabel="Load demo"
        onConfirm={() => {
          loadDemo()
          toast({ title: 'Demo data loaded' })
        }}
      />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset all data?"
        description="This deletes every session, task, drill score, roadmap edit, reading progress and the book PDFs stored in this browser. It cannot be undone."
        requireText="RESET"
        confirmLabel="Reset everything"
        onConfirm={resetAll}
      />
    </Card>
  )
}
