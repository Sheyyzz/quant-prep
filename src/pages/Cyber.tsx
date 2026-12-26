import { useState } from 'react'
import { startOfWeek } from 'date-fns'
import { ArrowDown, ArrowUp, BookOpen, Clock, Ellipsis, ExternalLink, Flag, ListPlus, Minus, Pencil, Play, Plus, Shield, Square, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SiteDialog } from '@/components/cyber/SiteDialog'
import { SiteLogo } from '@/components/cyber/SiteLogo'
import { EmptyState } from '@/components/EmptyState'
import { Bar, PageHeader, Properties } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Menu, type MenuOption } from '@/components/ui/menu'
import { useToast } from '@/components/ui/toast-context'
import { useData } from '@/data/hooks'
import { useLiveSession } from '@/data/live'
import type { CyberSite } from '@/data/types'
import { formatMinutes, toISODate, WEEK_OPTS } from '@/lib/dates'
import { cyberSubject, nextCyberMilestone, siteMilestone } from '@/lib/cyber'
import { monthLabel } from '@/lib/roadmap'
import { doneTime } from '@/lib/time'

const READING_URL = 'https://kth-ch.primo.exlibrisgroup.com/permalink/46KTH_INST/1es43m/alma99600120202456'

type Action = 'toggle' | 'up' | 'down' | 'edit' | 'remove'

export default function CyberPage() {
  const { data, upsert, setCollection } = useData()
  const { live, start, stop } = useLiveSession()
  const toast = useToast()
  const [dialog, setDialog] = useState<{ open: boolean; initial?: CyberSite }>({ open: false })

  const sites = data.cyberSites
  const active = sites.filter((s) => s.active)
  const next = sites.filter((s) => !s.active)
  const subject = cyberSubject(data.subjects)
  const now = new Date()
  const week = doneTime(data.sessions, now, { from: toISODate(startOfWeek(now, WEEK_OPTS)), to: toISODate(now) }).bySubject.get(subject?.id ?? '') ?? 0
  const milestone = nextCyberMilestone(data)

  const isLive = (s: CyberSite) => !!live && live.source === 'timer' && live.title === s.name && live.subjectId === subject?.id
  const setCount = (s: CyberSite, n: number) => upsert('cyberSites', { ...s, count: Math.max(0, Math.min(9999, n)) })

  /** Swaps with the neighbour of the same section. */
  const move = (s: CyberSite, dir: -1 | 1) => {
    const section = s.active ? active : next
    const other = section[section.indexOf(s) + dir]
    if (other) setCollection('cyberSites', sites.map((x) => (x === s ? other : x === other ? s : x)))
  }
  const onAction = (s: CyberSite, a: Action) => {
    if (a === 'toggle') upsert('cyberSites', { ...s, active: !s.active })
    else if (a === 'up') move(s, -1)
    else if (a === 'down') move(s, 1)
    else if (a === 'edit') setDialog({ open: true, initial: s })
    else {
      setCollection('cyberSites', sites.filter((x) => x.id !== s.id))
      toast({ title: 'Site removed', description: s.name, tone: 'error', action: { label: 'Undo', onClick: () => setCollection('cyberSites', sites) } })
    }
  }

  const siteMenu = (s: CyberSite) => {
    const section = s.active ? active : next
    const i = section.indexOf(s)
    const options: MenuOption<Action>[] = [
      { value: 'toggle', label: s.active ? 'Move to Up next' : 'Move to In progress', icon: <ListPlus className="size-4" /> },
      ...(i > 0 ? [{ value: 'up' as const, label: 'Move up', icon: <ArrowUp className="size-4" /> }] : []),
      ...(i < section.length - 1 ? [{ value: 'down' as const, label: 'Move down', icon: <ArrowDown className="size-4" /> }] : []),
      { value: 'edit', label: 'Edit', icon: <Pencil className="size-4" /> },
      { value: 'remove', label: 'Remove', icon: <Trash2 className="size-4" /> },
    ]
    return <Menu trigger={<Ellipsis />} label={`Options for ${s.name}`} align="right" options={options} onChange={(a) => onAction(s, a)} triggerClassName="min-h-8 w-8 justify-center rounded-md px-0 text-txt-secondary" />
  }

  /** Starts a calendar session and opens the site in a new tab (a real link, so popup blockers leave it alone). */
  const startButton = (s: CyberSite, primary: boolean) =>
    isLive(s) ? (
      <Button size="sm" variant="secondary" onClick={() => stop()} aria-label={`Stop the ${s.name} session`}>
        <Square /> Stop
      </Button>
    ) : (
      <Button asChild size="sm" variant={primary ? 'primary' : 'secondary'}>
        <a href={s.url} target="_blank" rel="noopener noreferrer" onClick={() => start({ title: s.name, subjectId: subject?.id ?? '' })} aria-label={`Start a session on ${s.name} (opens in a new tab)`}>
          <Play /> Start now
        </a>
      </Button>
    )

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Cyber"
        actions={
          <Button variant="secondary" onClick={() => setDialog({ open: true })}>
            <Plus /> Add site
          </Button>
        }
      />
      <Properties
        rows={[
          { icon: Clock, label: 'Practice this week', value: `${formatMinutes(week)} · lands in your calendar as “${subject?.name ?? 'Cyber'}”` },
          {
            icon: Flag,
            label: 'Next milestone',
            value: milestone ? (
              <Link to="/roadmap" className="hover:underline">
                {milestone.title} · {monthLabel(milestone.month, 'MMMM yyyy')}
              </Link>
            ) : (
              'None on the cyber track'
            ),
          },
        ]}
      />

      {sites.length === 0 ? (
        <EmptyState
          icon={Shield}
          title="No sites"
          description="Add the sites you practise on."
          action={
            <Button size="sm" onClick={() => setDialog({ open: true })}>
              <Plus /> Add site
            </Button>
          }
        />
      ) : (
        <>
          <section aria-labelledby="cyber-active" className="flex flex-col gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 id="cyber-active" className="text-[15px] font-semibold">
                In progress
              </h2>
              <span className="text-xs text-txt-tertiary">Two sites at a time works best</span>
            </div>
            {active.length === 0 && <p className="rounded-md border border-dashed border-border p-4 text-[13px] text-txt-secondary">Nothing in progress. Move a site here from its “…” menu below.</p>}
            <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {active.map((s) => {
                const ms = siteMilestone(s, data)
                return (
                  <li key={s.id} data-site={s.id} className="flex min-w-0 flex-col gap-3.5 rounded-md border border-border p-[18px]">
                    <div className="flex items-center gap-2.5">
                      <SiteLogo site={s} />
                      <h3 className="min-w-0 truncate text-[15px] font-medium">{s.name}</h3>
                      <span className="ml-auto shrink-0 text-xs text-txt-tertiary">{isLive(s) ? <span className="font-medium text-royal">Session running</span> : s.category}</span>
                      <div className="-my-1 -mr-2 shrink-0">{siteMenu(s)}</div>
                    </div>
                    {s.description && <p className="text-[13px] text-txt-secondary">{s.description}</p>}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <Counter site={s} onChange={(n) => setCount(s, n)} />
                      {s.goal && <Bar value={s.count / s.goal} className="w-36" label={`${s.name} progress`} />}
                    </div>
                    {ms && (
                      <p className="flex items-center gap-2 text-xs text-txt-secondary">
                        <Flag aria-hidden className="size-3.5 shrink-0 text-txt-tertiary" /> {ms.title} · {monthLabel(ms.month)}
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-2">
                      {startButton(s, true)}
                      <Button asChild size="sm" variant="secondary">
                        <a href={s.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink /> Open site
                        </a>
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          {next.length > 0 && (
            <section aria-labelledby="cyber-next" className="flex flex-col gap-2">
              <h2 id="cyber-next" className="text-[15px] font-semibold">
                Up next
              </h2>
              <ul className="flex flex-col">
                {next.map((s) => (
                  <li key={s.id} data-site={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border py-2.5">
                    <SiteLogo site={s} className="size-5" />
                    <h3 className="w-28 shrink-0 truncate text-[13px] font-medium" title={s.name}>
                      {s.name}
                    </h3>
                    <p className="order-last w-full text-[13px] text-txt-secondary lg:order-none lg:w-auto lg:min-w-0 lg:flex-1">{s.description}</p>
                    <div className="lg:w-56">
                      <Counter site={s} onChange={(n) => setCount(s, n)} />
                    </div>
                    <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
                      {startButton(s, false)}
                      <Button asChild size="iconSm" variant="secondary">
                        <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.name} in a new tab`} title="Open site">
                          <ExternalLink />
                        </a>
                      </Button>
                      {siteMenu(s)}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <a href={READING_URL} target="_blank" rel="noopener noreferrer" className="flex w-fit items-center gap-2 text-[13px] text-txt-secondary hover:text-ink">
        <BookOpen aria-hidden className="size-4 text-txt-tertiary" /> Reading: Bug Bounty Bootcamp, Vickie Li (KTH library) <ExternalLink aria-hidden className="size-3 text-txt-tertiary" />
      </a>

      <SiteDialog open={dialog.open} initial={dialog.initial} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
    </div>
  )
}

/** "− [ 4 ] + / 10 machines", with direct input. */
function Counter({ site, onChange }: { site: CyberSite; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft) onChange(Number(draft))
    setDraft(null)
  }
  const step = 'grid size-6 place-items-center rounded border border-border text-ink transition-colors hover:bg-hover disabled:opacity-40 [&_svg]:size-3'
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap text-[13px]">
      <button type="button" className={step} aria-label={`One less on ${site.name}`} disabled={site.count <= 0} onClick={() => onChange(site.count - 1)}>
        <Minus />
      </button>
      <input
        inputMode="numeric"
        aria-label={`${site.name}: ${site.unit} done`}
        className="tabular h-6 w-10 rounded bg-callout text-center font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
        value={draft ?? String(site.count)}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
      <button type="button" className={step} aria-label={`One more on ${site.name}`} onClick={() => onChange(site.count + 1)}>
        <Plus />
      </button>
      <span className="tabular ml-0.5 text-txt-secondary">
        {site.goal ? `/ ${site.goal} ` : ''}
        {site.unit}
      </span>
    </div>
  )
}
