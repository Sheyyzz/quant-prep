import { Checkbox } from '@/components/ui/checkbox'
import { Input, Select } from '@/components/ui/input'
import { BOOKS } from '@/data/books'
import { useData, useSubjects } from '@/data/hooks'
import { NEETCODE_TOTAL } from '@/data/types'
import { defaultRule, RULE_KINDS, type Rule, type RuleKind } from '@/lib/milestones'

/** Number field for a rule parameter (clamped, never empty). */
function NumberField({ label, value, min, max, suffix, onChange }: { label: string; value: number; min: number; max: number; suffix?: string; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-txt-secondary">
      {label}
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const n = Math.round(Number(e.target.value))
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)))
        }}
        className="tabular h-8 w-20"
      />
      {suffix}
    </label>
  )
}

/**
 * Auto-complete rule: a kind and its parameters (score, runs, solved count, book and %, subject and
 * hours, task count) — or the tasks linked to the milestone.
 */
export function RuleEditor({
  rule,
  onChange,
  taskIds,
  onTaskIds,
  steps,
}: {
  rule: Rule
  onChange: (r: Rule) => void
  taskIds: string[]
  onTaskIds: (ids: string[]) => void
  /** Number of checklist steps in the form (for the hint). */
  steps: number
}) {
  const { data } = useData()
  const { subjects } = useSubjects()
  /** Updates parameters of the current kind. */
  const patch = (p: Record<string, number | string>) => onChange({ ...rule, ...p } as Rule)
  const tasks = data.tasks.filter((t) => !t.done || taskIds.includes(t.id)).sort((a, b) => Number(taskIds.includes(b.id)) - Number(taskIds.includes(a.id)))

  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-1 text-xs text-txt-secondary">Auto-complete</legend>
      <Select aria-label="Auto-complete rule" value={rule.kind} onChange={(e) => onChange(defaultRule(e.target.value as RuleKind, subjects[0]?.id, data.cyberSites[0]?.id))}>
        {RULE_KINDS.map((k) => (
          <option key={k.kind} value={k.kind}>
            {k.label}
          </option>
        ))}
      </Select>
      {rule.kind !== 'none' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-subtle p-3">
          {rule.kind === 'zetamac-best' && <NumberField label="Best score ≥" value={rule.score} min={1} max={300} onChange={(n) => patch({ score: n })} />}
          {rule.kind === 'zetamac-streak' && (
            <>
              <NumberField label="Runs in a row" value={rule.runs} min={1} max={20} onChange={(n) => patch({ runs: n })} />
              <NumberField label="each ≥" value={rule.score} min={1} max={300} onChange={(n) => patch({ score: n })} />
            </>
          )}
          {rule.kind === 'neetcode' && <NumberField label="Solved ≥" value={rule.solved} min={1} max={NEETCODE_TOTAL} suffix={`/ ${NEETCODE_TOTAL}`} onChange={(n) => patch({ solved: n })} />}
          {rule.kind === 'book' && (
            <>
              <label className="flex items-center gap-2 text-[13px] text-txt-secondary">
                Book
                <Select aria-label="Book" value={rule.bookId} onChange={(e) => patch({ bookId: e.target.value })} className="h-8 bg-white">
                  {BOOKS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </Select>
              </label>
              <NumberField label="Sections solved ≥" value={rule.pct} min={1} max={100} suffix="%" onChange={(n) => patch({ pct: n })} />
            </>
          )}
          {(rule.kind === 'hours' || rule.kind === 'tasks-count') && (
            <label className="flex items-center gap-2 text-[13px] text-txt-secondary">
              Subject
              <Select aria-label="Subject" value={rule.subjectId} onChange={(e) => patch({ subjectId: e.target.value })} className="h-8 bg-white" aria-invalid={rule.kind === 'hours' && !rule.subjectId}>
                {rule.kind === 'tasks-count' ? <option value="any">Any subject</option> : !rule.subjectId && <option value="">Pick a subject</option>}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {rule.kind === 'hours' && <NumberField label="Hours ≥" value={rule.hours} min={1} max={9999} suffix="h (past sessions)" onChange={(n) => patch({ hours: n })} />}
          {rule.kind === 'tasks-count' && <NumberField label="Tasks done ≥" value={rule.count} min={1} max={9999} onChange={(n) => patch({ count: n })} />}
          {rule.kind === 'site' && (
            <>
              <label className="flex items-center gap-2 text-[13px] text-txt-secondary">
                Site
                <Select aria-label="Cyber site" value={rule.siteId} onChange={(e) => patch({ siteId: e.target.value })} className="h-8 bg-white">
                  {!data.cyberSites.some((s) => s.id === rule.siteId) && <option value={rule.siteId}>{rule.siteId ? 'Removed site' : 'No site yet'}</option>}
                  {data.cyberSites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </label>
              <NumberField label="Count ≥" value={rule.count} min={1} max={9999} suffix={data.cyberSites.find((s) => s.id === rule.siteId)?.unit} onChange={(n) => patch({ count: n })} />
            </>
          )}
          {rule.kind === 'checklist' && <p className="text-[13px] text-txt-secondary">{steps ? `Checks itself when the ${steps} steps above are done.` : 'Add checklist steps above.'}</p>}
          {rule.kind === 'tasks-linked' && (
            <div className="flex w-full flex-col gap-1.5">
              <p className="text-[13px] text-txt-secondary">Checks itself when every task picked here is done ({taskIds.length} linked).</p>
              {tasks.length === 0 ? (
                <p className="text-[13px] text-txt-tertiary">No open task — add some in Tasks.</p>
              ) : (
                <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded border border-border bg-white p-2 scrollbar-thin" aria-label="Linked tasks">
                  {tasks.map((t) => (
                    <li key={t.id}>
                      <label className="flex items-center gap-2 text-[13px]">
                        <Checkbox checked={taskIds.includes(t.id)} onCheckedChange={(v) => onTaskIds(v === true ? [...taskIds, t.id] : taskIds.filter((x) => x !== t.id))} />
                        <span className={t.done ? 'text-txt-tertiary line-through' : ''}>{t.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </fieldset>
  )
}
