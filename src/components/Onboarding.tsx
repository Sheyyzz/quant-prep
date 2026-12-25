import { useState, type FormEvent } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowRight, LayoutGrid, LineChart, Shield, Target, type LucideIcon } from 'lucide-react'
import mark from '@/assets/mark.svg'
import { APPLICATIONS_OPEN, DEFAULT_PROFILE } from '@/data/defaults'
import { useData } from '@/data/hooks'
import { TRACK_LABEL, type DefaultTrack } from '@/data/types'
import { isISODate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Field } from './ui/label'
import { useToast } from './ui/toast-context'

const TRACK_CARDS: { id: DefaultTrack; icon: LucideIcon; hint: string }[] = [
  { id: 'trader', icon: LineChart, hint: 'Probability, mental math, market making' },
  { id: 'dev', icon: LayoutGrid, hint: 'C++, algorithms, systems' },
  { id: 'researcher', icon: Target, hint: 'Stats, ML, stochastic calculus' },
  { id: 'cyber', icon: Shield, hint: 'Web security, CTFs' },
]

export function Onboarding() {
  const { firstRun, completeOnboarding } = useData()
  const toast = useToast()
  const [name, setName] = useState('')
  const [track, setTrack] = useState<DefaultTrack>('trader')
  const [targetDate, setTargetDate] = useState(APPLICATIONS_OPEN)
  const [weekly, setWeekly] = useState('12')

  if (!firstRun) return null

  const finish = (withDemo: boolean) => {
    const hours = Number(weekly)
    completeOnboarding(
      {
        ...DEFAULT_PROFILE,
        name: name.trim() || (withDemo ? DEFAULT_PROFILE.name : 'You'),
        track,
        targetDate: isISODate(targetDate) ? targetDate : APPLICATIONS_OPEN,
        weeklyGoalHours: Number.isFinite(hours) && hours > 0 ? hours : undefined,
        goal: `${TRACK_LABEL[track]} internship`,
        school: withDemo ? DEFAULT_PROFILE.school : undefined,
      },
      withDemo,
    )
    toast({
      title: withDemo ? 'Workspace ready with demo data' : 'Fresh workspace ready',
      description: withDemo ? 'Load or reset data anytime from Settings.' : 'Add your first session or task to get going.',
    })
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    finish(true)
  }

  return (
    <DialogPrimitive.Root open>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 overflow-hidden bg-canvas">
          <svg aria-hidden className="absolute inset-x-0 bottom-0 h-[55%] w-full" viewBox="0 0 1440 560" preserveAspectRatio="none">
            <defs>
              <linearGradient id="ob-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#B6C4F6" stopOpacity=".35" />
                <stop offset="1" stopColor="#1F3FD1" stopOpacity=".35" />
              </linearGradient>
            </defs>
            <path d="M0 300C260 220 520 240 760 300S1200 120 1440 160V560H0Z" fill="url(#ob-g)" />
            <path d="M0 380C300 300 600 420 900 360S1300 260 1440 300V560H0Z" fill="#1F3FD1" fillOpacity=".12" />
          </svg>
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[600px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-4xl bg-white p-6 text-ink shadow-[0_24px_64px_-16px_rgba(31,63,209,0.25)] focus:outline-none sm:p-10"
        >
          <form onSubmit={onSubmit} className="flex flex-col gap-5">
            <div className="flex items-center gap-2.5">
              <img src={mark} width={36} height={36} alt="" className="[&]:rounded-xl" />
              <span className="text-[15px] font-medium">Quant Prep</span>
            </div>
            <div>
              <DialogPrimitive.Title className="text-[28px] font-medium leading-[1.15] tracking-[-1px] sm:text-[32px]">
                Welcome! Let’s set up your prep.
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-3 text-[13px] leading-relaxed text-txt-secondary">
                Quant Prep tracks your sessions, tasks, mental-math scores and roadmap until applications open.
                Everything stays in your browser.
              </DialogPrimitive.Description>
            </div>
            <Field label="Your name" htmlFor="ob-name">
              <Input id="ob-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Johnson" />
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-xs text-txt-secondary">Which role are you preparing for?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TRACK_CARDS.map(({ id, icon: Icon, hint }) => {
                  const sel = track === id
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={sel}
                      onClick={() => setTrack(id)}
                      className={cn(
                        'flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition-colors',
                        sel ? 'border-royal bg-royal-50 text-royal' : 'border-border hover:bg-subtle',
                      )}
                    >
                      <Icon className={cn('size-5', sel ? 'text-royal' : 'text-txt-secondary')} />
                      <span className="text-[15px] font-medium">{TRACK_LABEL[id]}</span>
                      <span className="text-xs leading-snug text-txt-secondary">{hint}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Applications open" htmlFor="ob-date">
                <Input id="ob-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
              </Field>
              <Field label="Weekly goal (hours)" htmlFor="ob-weekly">
                <Input id="ob-weekly" type="number" min={1} max={80} value={weekly} onChange={(e) => setWeekly(e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button variant="ghost" onClick={() => finish(false)}>
                Start empty
              </Button>
              <Button type="submit">
                <ArrowRight /> Get started with demo data
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
