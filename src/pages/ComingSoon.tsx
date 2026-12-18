import { Card } from '@/components/ui/card'

export function ComingSoon({ title }: { title: string }) {
  return (
    <Card className="flex-1">
      <h1 className="text-[32px] font-medium tracking-[-1px]">{title}</h1>
      <p className="mt-2 text-[13px] text-txt-secondary">This view is being built.</p>
    </Card>
  )
}
