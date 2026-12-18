import type { BookProgress, ProblemStatus } from '../types'
import { GREEN_BOOK, problemId, type BookChapter, type BookIndex, type BookSection } from './greenBook'

export type { BookChapter, BookIndex, BookSection }
export { GREEN_BOOK, problemId }

/** Books available in the Library. Add another index here (Heard on the Street, Natenberg…). */
export const BOOKS: BookIndex[] = [GREEN_BOOK]

export function getBook(id: string): BookIndex | undefined {
  return BOOKS.find((b) => b.id === id)
}

export interface FlatProblem {
  id: string
  title: string
  page: number
  chapter: BookChapter
  section: BookSection
}

const flatCache = new Map<string, FlatProblem[]>()

/** Problems in reading order (chapter → section → problem). */
export function flatProblems(book: BookIndex): FlatProblem[] {
  const hit = flatCache.get(book.id)
  if (hit) return hit
  const out: FlatProblem[] = []
  for (const chapter of book.chapters)
    for (const section of chapter.sections)
      section.problems.forEach(([title, page], i) => out.push({ id: problemId(section.id, i), title, page, chapter, section }))
  flatCache.set(book.id, out)
  return out
}

export const toPrinted = (book: BookIndex, pdfPage: number) => pdfPage - book.pdfPageOffset
export const toPdf = (book: BookIndex, printedPage: number) => printedPage + book.pdfPageOffset

export interface Location {
  printedPage: number
  chapter?: BookChapter
  section?: BookSection
  /** Problems starting on this page, plus the last one that started before it (it may span pages). */
  problems: FlatProblem[]
}

export function locate(book: BookIndex, pdfPage: number): Location {
  const printedPage = toPrinted(book, pdfPage)
  if (printedPage < 1) return { printedPage, problems: [] }
  let chapter: BookChapter | undefined
  let section: BookSection | undefined
  for (const c of book.chapters) {
    if (c.page > printedPage) break
    chapter = c
    section = undefined
    for (const s of c.sections) {
      if (s.page > printedPage) break
      section = s
    }
  }
  const all = flatProblems(book)
  const onPage = all.filter((p) => p.page === printedPage)
  const before = [...all].reverse().find((p) => p.page < printedPage)
  const problems = before ? [before, ...onPage] : onPage
  return { printedPage, chapter, section, problems }
}

export type Status = ProblemStatus['status']
export const STATUSES: Status[] = ['todo', 'solved', 'review', 'skipped']
export const nextStatus = (s: Status): Status => STATUSES[(STATUSES.indexOf(s) + 1) % STATUSES.length]
export const STATUS_LABEL: Record<Status, string> = { todo: 'To do', solved: 'Solved', review: 'Review', skipped: 'Skipped' }

export function statusMap(progress?: BookProgress): Map<string, Status> {
  return new Map((progress?.statuses ?? []).map((s) => [s.problemId, s.status]))
}

export function bookStats(book: BookIndex, progress?: BookProgress) {
  const map = statusMap(progress)
  const all = flatProblems(book)
  const solved = all.filter((p) => map.get(p.id) === 'solved').length
  const byChapter = book.chapters.map((c) => {
    const list = all.filter((p) => p.chapter.id === c.id)
    return { chapter: c, total: list.length, solved: list.filter((p) => map.get(p.id) === 'solved').length }
  })
  return { total: all.length, solved, byChapter }
}

/** Journal subject for a chapter (ids from the default subjects; Probability otherwise). */
export function chapterSubject(bookId: string, chapterId?: string): string {
  if (bookId !== 'green-book') return 'sub-prob'
  return { '3': 'sub-ml', '6': 'sub-mm', '7': 'sub-cpp' }[chapterId ?? ''] ?? 'sub-prob'
}

export function emptyProgress(): BookProgress {
  return { lastPdfPage: 1, statuses: [], readingSeconds: 0 }
}
