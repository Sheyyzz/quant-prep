import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast-context'
import { DEFAULT_CYBER_SITES } from '@/data/defaults'
import { useData } from '@/data/hooks'
import type { CyberSite } from '@/data/types'
import { siteUrl } from '@/lib/cyber'
import { uid } from '@/lib/utils'
import { SiteLogo } from './SiteLogo'

/** Add a site to the Cyber tab, or edit one. */
export function SiteDialog({ open, initial, onOpenChange }: { open: boolean; initial?: CyberSite; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">{open && <SiteForm initial={initial} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function SiteForm({ initial, onDone }: { initial?: CyberSite; onDone: () => void }) {
  const { data, upsert } = useData()
  const toast = useToast()
  const [name, setName] = useState(initial?.name ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [unit, setUnit] = useState(initial?.unit ?? 'challenges')
  const [goal, setGoal] = useState(initial?.goal ? String(initial.goal) : '')
  const [errors, setErrors] = useState<{ name?: string; url?: string }>({})
  // Default sites removed earlier can come back in one click (their milestones find them again).
  const missing = initial ? [] : DEFAULT_CYBER_SITES.filter((d) => !data.cyberSites.some((s) => s.id === d.id))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const link = siteUrl(url)
    const errs = { name: name.trim() ? undefined : 'Give the site a name.', url: link ? undefined : 'Enter a web address, e.g. overthewire.org.' }
    setErrors(errs)
    if (errs.name || !link) return
    upsert('cyberSites', {
      id: initial?.id ?? uid('site-'),
      name: name.trim(),
      url: link,
      description: description.trim() || undefined,
      category: category.trim() || undefined,
      unit: unit.trim() || 'challenges',
      count: initial?.count ?? 0,
      goal: Number(goal) || undefined,
      active: initial?.active ?? false,
    })
    toast({ title: initial ? 'Site updated' : 'Site added', description: initial ? name.trim() : `${name.trim()} is in Up next` })
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate className="contents">
      <DialogHeader title={initial ? 'Edit site' : 'Add a site'} />
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-txt-secondary">Put back:</span>
          {missing.map((d) => (
            <Button
              key={d.id}
              size="sm"
              variant="secondary"
              onClick={() => {
                upsert('cyberSites', { ...d, active: false })
                toast({ title: 'Site added', description: `${d.name} is in Up next` })
                onDone()
              }}
            >
              <SiteLogo site={d} className="size-4" /> {d.name}
            </Button>
          ))}
        </div>
      )}
      <Field label="Name" htmlFor="site-name" error={errors.name}>
        <Input id="site-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="OverTheWire" aria-invalid={!!errors.name} />
      </Field>
      <Field label="Web address" htmlFor="site-url" error={errors.url}>
        <Input id="site-url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="overthewire.org" aria-invalid={!!errors.url} />
      </Field>
      <Field label="What it's for (optional)" htmlFor="site-desc">
        <Input id="site-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Linux and shell wargames over SSH" />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Category (optional)" htmlFor="site-cat">
          <Input id="site-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Linux" />
        </Field>
        <Field label="You count" htmlFor="site-unit">
          <Input id="site-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="levels" />
        </Field>
        <Field label="Goal (optional)" htmlFor="site-goal">
          <Input id="site-goal" inputMode="numeric" value={goal} onChange={(e) => setGoal(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="30" />
        </Field>
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">
          {!initial && <Plus />} {initial ? 'Save changes' : 'Add site'}
        </Button>
      </DialogFooter>
    </form>
  )
}
