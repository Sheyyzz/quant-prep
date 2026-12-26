import type { AppData, CyberSite, Milestone, Subject } from '@/data/types'

/** A clean http(s) link ("pwn.college" → "https://pwn.college/"), or null. Anything else (javascript:…) is refused. */
export function siteUrl(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^/]+:\d+(\/|$)/.test(text) ? text : `https://${text}`)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

/** The Cyber subject by default, else one that looks like it, else the first subject. */
export function cyberSubject(subjects: Subject[]): Subject | undefined {
  return subjects.find((s) => s.id === 'sub-cyber') ?? subjects.find((s) => /cyber|secu|sécu|hack|ctf/i.test(s.name)) ?? subjects[0]
}

const byMonth = (a: Milestone, b: Milestone) => a.month.localeCompare(b.month) || a.order - b.order

/** Next open milestone of the cyber track. */
export function nextCyberMilestone(data: AppData): Milestone | undefined {
  return data.milestones.filter((m) => !m.done && m.tracks.includes('cyber')).sort(byMonth)[0]
}

/** Next open milestone that counts this site ('site:<id>:<n>'). */
export function siteMilestone(site: CyberSite, data: AppData): Milestone | undefined {
  return data.milestones.filter((m) => !m.done && m.autoProgress?.startsWith(`site:${site.id}:`)).sort(byMonth)[0]
}
