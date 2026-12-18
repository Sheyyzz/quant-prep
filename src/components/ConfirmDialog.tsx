import { useState, type ReactNode } from 'react'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from './ui/dialog'
import { Input } from './ui/input'

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Delete',
  tone = 'danger',
  requireText,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel?: string
  tone?: 'danger' | 'primary'
  /** User must type this exact text to enable the confirm button. */
  requireText?: string
  onConfirm: () => void
  children?: ReactNode
}) {
  const [typed, setTyped] = useState('')
  const blocked = !!requireText && typed !== requireText
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped('')
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-w-[440px]">
        <DialogHeader title={title} />
        {description && <div className="-mt-2 text-[13px] leading-relaxed text-txt-secondary">{description}</div>}
        {children}
        {requireText && (
          <div className="flex flex-col gap-2">
            <label htmlFor="confirm-text" className="text-xs text-txt-secondary">
              Type <span className="font-medium text-ink">{requireText}</span> to confirm
            </label>
            <Input
              id="confirm-text"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireText}
            />
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={tone === 'danger' ? 'dangerSolid' : 'primary'}
            disabled={blocked}
            onClick={() => {
              onConfirm()
              setTyped('')
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
