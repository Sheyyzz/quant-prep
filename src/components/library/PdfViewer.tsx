import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronDown, ChevronUp, Loader2, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const GAP = 12

export interface PdfViewerProps {
  blob: Blob
  initialPage: number
  /** Changes to `nonce` trigger a scroll to `page`. */
  jump: { page: number; nonce: number } | null
  onPageChange: (pdfPage: number) => void
  onLoaded: (numPages: number) => void
  onError: (message: string) => void
  /** Rendered above the scroll area (sticky position header). */
  header?: ReactNode
  toolbarExtra?: ReactNode
}

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** Continuous-scroll PDF viewer: lazy page rendering, zoom, go to page, visible-page tracking. */
export function PdfViewer({ blob, initialPage, jump, onPageChange, onLoaded, onError, header, toolbarExtra }: PdfViewerProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [base, setBase] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [page, setPage] = useState(initialPage)
  const [pageInput, setPageInput] = useState(String(initialPage))
  const [scrollRef, width] = useElementWidth<HTMLDivElement>()
  const ratios = useRef(new Map<number, number>())
  const restored = useRef(false)
  const pageRef = useRef(page)
  pageRef.current = page

  // Load the document
  useEffect(() => {
    let cancelled = false
    let task: ReturnType<typeof pdfjs.getDocument> | null = null
    ;(async () => {
      try {
        const data = new Uint8Array(await blob.arrayBuffer())
        if (cancelled) return
        // Scanned PDFs need pdf.js' WebAssembly decoders (JBIG2, JPEG 2000), served by vite.config.ts.
        const wasmUrl = new URL(`${import.meta.env.BASE_URL}pdfjs/wasm/`, window.location.origin).href
        task = pdfjs.getDocument({ data, wasmUrl })
        const loaded = await task.promise
        if (cancelled) return
        const first = await loaded.getPage(1)
        const vp = first.getViewport({ scale: 1 })
        setBase({ w: vp.width, h: vp.height })
        setDoc(loaded)
        onLoaded(loaded.numPages)
      } catch (e) {
        if (!cancelled) onError(e instanceof Error ? e.message : 'Could not open this PDF.')
      }
    })()
    return () => {
      cancelled = true
      void task?.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob])

  const scale = base && width ? ((width - 2 * GAP) / base.w) * zoom : 0
  const pageW = base ? base.w * scale : 0
  const pageH = base ? base.h * scale : 0

  const scrollToPage = useCallback(
    (n: number, smooth = false) => {
      const root = scrollRef.current
      const el = root?.querySelector<HTMLElement>(`[data-page="${n}"]`)
      if (root && el) root.scrollTo({ top: el.offsetTop - GAP, behavior: smooth ? 'smooth' : 'auto' })
    },
    [scrollRef],
  )

  // Restore the last position once sizes are known
  useEffect(() => {
    if (!doc || !scale || restored.current) return
    restored.current = true
    requestAnimationFrame(() => scrollToPage(Math.min(Math.max(1, initialPage), doc.numPages)))
  }, [doc, scale, initialPage, scrollToPage])

  // Keep the same page in view when zooming
  useEffect(() => {
    if (restored.current) requestAnimationFrame(() => scrollToPage(pageRef.current))
  }, [zoom, scrollToPage])

  // External jumps (TOC, chips)
  useEffect(() => {
    if (!jump || !doc) return
    const target = Math.min(Math.max(1, jump.page), doc.numPages)
    scrollToPage(target, Math.abs(target - pageRef.current) <= 3)
  }, [jump, doc, scrollToPage])

  // Most visible page
  useEffect(() => {
    const root = scrollRef.current
    if (!doc || !root || !scale) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) ratios.current.set(Number((e.target as HTMLElement).dataset.page), e.intersectionRatio)
        let best = pageRef.current
        let bestRatio = -1
        for (const [n, r] of ratios.current) if (r > bestRatio || (r === bestRatio && n < best)) [best, bestRatio] = [n, r]
        if (bestRatio > 0 && best !== pageRef.current) {
          setPage(best)
          setPageInput(String(best))
          onPageChange(best)
        }
      },
      { root, threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
    )
    root.querySelectorAll('[data-page]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [doc, scale, scrollRef, onPageChange])

  // Smooth-scroll only short hops: a long smooth scroll would start rendering every page it passes.
  const go = (n: number) => {
    if (!doc) return
    const target = Math.min(Math.max(1, n), doc.numPages)
    scrollToPage(target, Math.abs(target - page) <= 3)
  }
  const zi = ZOOMS.indexOf(zoom)

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-1 pb-3">
        <Button variant="secondary" size="iconSm" aria-label="Previous page" onClick={() => go(page - 1)} disabled={!doc || page <= 1}>
          <ChevronUp />
        </Button>
        <Button variant="secondary" size="iconSm" aria-label="Next page" onClick={() => go(page + 1)} disabled={!doc || page >= (doc?.numPages ?? 1)}>
          <ChevronDown />
        </Button>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            go(parseInt(pageInput, 10) || page)
          }}
          className="flex items-center gap-1.5 text-[13px] text-txt-secondary"
        >
          <label htmlFor="pdf-page" className="sr-only">
            Go to PDF page
          </label>
          <input
            id="pdf-page"
            inputMode="numeric"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
            onBlur={() => setPageInput(String(page))}
            className="tabular h-9 w-14 rounded-xl border border-border bg-subtle text-center text-ink focus:border-royal focus:outline-none"
          />
          / {doc?.numPages ?? '…'}
        </form>
        <div className="ml-auto flex items-center gap-1">
          {toolbarExtra}
          <Button variant="ghost" size="iconSm" aria-label="Zoom out" onClick={() => setZoom(ZOOMS[Math.max(0, zi - 1)])} disabled={zi <= 0}>
            <Minus />
          </Button>
          <button type="button" onClick={() => setZoom(1)} className="tabular w-12 rounded-full py-1 text-center text-[13px] hover:bg-subtle" aria-label="Reset zoom to fit width">
            {Math.round(zoom * 100)}%
          </button>
          <Button variant="ghost" size="iconSm" aria-label="Zoom in" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zi + 1)])} disabled={zi >= ZOOMS.length - 1}>
            <Plus />
          </Button>
        </div>
      </div>
      {header}
      <div
        ref={scrollRef}
        className="relative h-[calc(100dvh-330px)] min-h-[420px] shrink-0 overflow-auto rounded-2xl bg-subtle scrollbar-thin"
        aria-label="Book pages"
      >
        {!doc || !scale ? (
          <div className="grid h-full place-items-center text-[13px] text-txt-secondary">
            <span className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Opening PDF…
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center" style={{ gap: GAP, padding: GAP }}>
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPage key={i + 1} doc={doc} n={i + 1} scale={scale} width={pageW} height={pageH} rootRef={scrollRef} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const PdfPage = memo(function PdfPage({
  doc,
  n,
  scale,
  width,
  height,
  rootRef,
}: {
  doc: PDFDocumentProxy
  n: number
  scale: number
  width: number
  height: number
  rootRef: React.RefObject<HTMLDivElement | null>
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)
  const [rendered, setRendered] = useState(false)

  // Only pages near the viewport keep a canvas (memory stays flat on 200+ page scans).
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: rootRef.current, rootMargin: '1200px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [rootRef])

  useEffect(() => {
    if (!near || !canvas.current) return
    let task: RenderTask | null = null
    let cancelled = false
    setRendered(false)
    ;(async () => {
      try {
        const page = await doc.getPage(n)
        if (cancelled || !canvas.current) return
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const vp = page.getViewport({ scale: scale * dpr })
        const c = canvas.current
        c.width = Math.floor(vp.width)
        c.height = Math.floor(vp.height)
        task = page.render({ canvas: c, viewport: vp })
        await task.promise
        if (!cancelled) setRendered(true)
      } catch {
        /* cancelled render or broken page: keep the placeholder */
      }
    })()
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [near, doc, n, scale])

  return (
    <div
      ref={wrap}
      data-page={n}
      className="relative shrink-0 overflow-hidden rounded-lg bg-white shadow-[0_1px_2px_rgba(18,18,23,.06),0_8px_24px_-12px_rgba(18,18,23,.18)]"
      style={{ width, height }}
      aria-label={`Page ${n}`}
    >
      {near && <canvas ref={canvas} className={cn('block size-full transition-opacity', rendered ? 'opacity-100' : 'opacity-0')} />}
      {!rendered && <span className="absolute inset-0 grid place-items-center text-xs text-txt-tertiary">{n}</span>}
    </div>
  )
})
