import { useContext, useMemo } from 'react'
import { DataContext } from './context'
import type { Subject } from './types'

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside <DataProvider>')
  return ctx
}

export function useProfile() {
  return useData().data.profile
}

const FALLBACK: Subject = { id: '', name: 'No subject', color: '#A2A5B5' }

export function useSubjects() {
  const subjects = useData().data.subjects
  return useMemo(() => {
    const byId = new Map(subjects.map((s) => [s.id, s]))
    return { subjects, byId, get: (id?: string) => (id && byId.get(id)) || FALLBACK }
  }, [subjects])
}
