import { useContext, useMemo } from 'react'
import { DataContext } from './context'
import type { RoadmapTrack, Subject } from './types'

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

const NO_TRACK: RoadmapTrack = { id: '', label: 'Unknown track', color: '#A2A5B5' }

/** Roadmap tracks (customisable) with a lookup by id. */
export function useTracks() {
  const tracks = useData().data.roadmap.tracks
  return useMemo(() => {
    const byId = new Map(tracks.map((t) => [t.id, t]))
    return { tracks, byId, get: (id?: string) => (id && byId.get(id)) || { ...NO_TRACK, id: id ?? '' } }
  }, [tracks])
}
