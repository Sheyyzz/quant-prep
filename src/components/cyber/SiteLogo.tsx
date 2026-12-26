import { useState } from 'react'
import crackmes from '@/assets/sites/crackmes.png'
import cryptohack from '@/assets/sites/cryptohack.png'
import htb from '@/assets/sites/htb.png'
import portswigger from '@/assets/sites/portswigger.png'
import pwnCollege from '@/assets/sites/pwn-college.png'
import rootMe from '@/assets/sites/root-me.png'
import type { CyberSite } from '@/data/types'
import { cn } from '@/lib/utils'

const LOGOS: Record<string, string> = { htb, portswigger, 'pwn-college': pwnCollege, crackmes, cryptohack, 'root-me': rootMe }

/** Bundled logo for the default sites, the site's own favicon for added ones, its initial as a last resort. */
export function SiteLogo({ site, className }: { site: Pick<CyberSite, 'id' | 'name' | 'url'>; className?: string }) {
  const src = LOGOS[site.id] ?? new URL('/favicon.ico', site.url).href
  const [failed, setFailed] = useState<string | null>(null)
  const box = cn('size-[22px] shrink-0 rounded', className)
  if (failed === src)
    return (
      <span aria-hidden className={cn(box, 'grid place-items-center bg-callout text-xs font-semibold text-txt-secondary')}>
        {site.name.trim()[0]?.toUpperCase()}
      </span>
    )
  return <img src={src} alt="" referrerPolicy="no-referrer" className={cn(box, 'object-contain')} onError={() => setFailed(src)} />
}
