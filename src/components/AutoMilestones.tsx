import { useEffect, useRef } from 'react'
import { useData } from '@/data/hooks'
import { autoState } from '@/lib/milestones'
import { useToast } from './ui/toast-context'

/**
 * Checks milestones with an `autoProgress` rule when their condition becomes met.
 * Only the "not met → met" transition (or met on first load) checks a milestone,
 * so a user can still uncheck it by hand without it flipping straight back.
 */
export function AutoMilestones() {
  const { data, firstRun, upsert } = useData()
  const toast = useToast()
  const wasMet = useRef(new Map<string, boolean>())

  useEffect(() => {
    if (firstRun) return
    for (const m of data.milestones) {
      const met = !!autoState(m.autoProgress, data, m)?.met
      const before = wasMet.current.get(m.id)
      wasMet.current.set(m.id, met)
      if (met && before !== true && !m.done) {
        upsert('milestones', { ...m, done: true, doneAt: new Date().toISOString() })
        toast({ title: `Milestone unlocked: ${m.title}`, description: 'Checked automatically on your roadmap', tone: 'milestone' })
      }
    }
  }, [data, firstRun, upsert, toast])

  return null
}
