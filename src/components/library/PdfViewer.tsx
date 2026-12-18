import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronDown, ChevronUp, Loader2, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
const MIN_ZOOM = ZOOMS[0]
const MAX_ZOOM = ZOOMS[ZOOMS.length - 1]
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))
/** Re-render pages only once a pinch pauses; meanwhile the old bitmap is stretched. */
const RENDER_DELAY_MS = 150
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

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, size.width, size.height] as const
}

type Fit = 'width' | 'page'
const FIT_KEY = 'quant-prep:ui:pdf-fit'
function loadFit(): Fit {
  try {
    return localStorage.getItem(FIT_KEY) === 'page' ? 'page' : 'width'
  } catch {
    return 'width'
  }
}

/** Continuous-scroll PDF viewer: lazy page rendering, zoom, go to page, visible-page tracking. */
export function PdfViewer({ blob, initialPage, jump, onPageChange, onLoaded, onError, header, toolbarExtra }: PdfViewerProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [base, setBase] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [page, setPage] = useState(initialPage)
  const [pageInput, setPageInput] = useState(String(initialPage))
  const [scrollRef, width, height] = useElementSize<HTMLDivElement>()
  const [fit, setFit] = useState<Fit>(loadFit)
  const toggleFit = () =>
    setFit((f) => {
      const next = f === 'width' ? 'page' : 'width'
      try {
        localStorage.setItem(FIT_KEY, next)
      } catch {
        /* per-browser convenience only */
      }
      return next
    })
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

  // Fit width: page as wide as the reader. Fit page: whole page visible (short windows).
  const fitScale = base && width ? (fit === 'page' && height ? Math.min((width - 2 * GAP) / base.w, (height - 2 * GAP) / base.h) : (width - 2 * GAP) / base.w) : 0
  const scale = fitScale * zoom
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

  // Pinch-zoom keeps the point under the fingers in place; other size changes keep the current page.
  const pinchAnchor = useRef<{ x: number; y: number; page: number; relX: number; relY: number } | null>(null)
  const prevScale = useRef(scale)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom

  // Keep the same page in view whenever the page size changes (zoom, fit mode, focus, full screen, resize).
  // Layout effect: runs before the browser paints and before visibility tracking sees the new layout.
  useLayoutEffect(() => {
    const root = scrollRef.current
    const old = prevScale.current
    prevScale.current = scale
    if (!restored.current || !scale || !root) return
    const a = pinchAnchor.current
    pinchAnchor.current = null
    const el = a && old ? root.querySelector<HTMLElement>(`[data-page="${a.page}"]`) : null
    if (a && el) {
      // Put the same spot of the same page back under the fingers (pages are centred, so work per page).
      root.scrollLeft = el.offsetLeft + a.relX * el.offsetWidth - a.x
      root.scrollTop = el.offsetTop + a.relY * el.offsetHeight - a.y
      return
    }
    scrollToPage(pageRef.current)
  }, [scale, scrollToPage, scrollRef])

  // Touchpad pinch: Chrome / Edge / Firefox send wheel events with ctrlKey; Safari sends gesture events.
  useEffect(() => {
    const root = scrollRef.current
    if (!root || !doc) return
    const zoomAt = (factor: number, clientX: number, clientY: number) => {
      // Already at the min/max zoom: nothing will re-lay out, so don't leave an anchor behind.
      if (clampZoom(zoomRef.current * factor) === zoomRef.current) return
      const rect = root.getBoundingClientRect()
      // Remember which page and which spot of it is under the pointer (first event of a burst wins).
      if (!pinchAnchor.current) {
        const pageEl = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-page]')
        const target = pageEl && root.contains(pageEl) ? pageEl : null
        if (target) {
          const r = target.getBoundingClientRect()
          pinchAnchor.current = {
            x: clientX - rect.left,
            y: clientY - rect.top,
            page: Number(target.dataset.page),
            relX: (clientX - r.left) / r.width,
            relY: (clientY - r.top) / r.height,
          }
        }
      }
      setZoom((z) => clampZoom(z * factor))
    }
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return // plain scroll stays a scroll
      e.preventDefault() // stop the browser from zooming the whole app
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomAt(Math.exp(-delta * 0.01), e.clientX, e.clientY)
    }
    let gestureStart = 1
    type GestureEvt = Event & { scale: number; clientX: number; clientY: number }
    const onGestureStart = (e: Event) => {
      e.preventDefault()
      gestureStart = 1
    }
    const onGestureChange = (e: Event) => {
      const g = e as GestureEvt
      e.preventDefault()
      zoomAt(g.scale / gestureStart, g.clientX, g.clientY)
      gestureStart = g.scale
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    root.addEventListener('gesturestart', onGestureStart)
    root.addEventListener('gesturechange', onGestureChange)
    return () => {
      root.removeEventListener('wheel', onWheel)
      root.removeEventListener('gesturestart', onGestureStart)
      root.removeEventListener('gesturechange', onGestureChange)
    }
  }, [doc, scrollRef])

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
  // Buttons step through ZOOMS from wherever a pinch left the zoom.
  const zoomOut = () => setZoom((z) => [...ZOOMS].reverse().find((x) => x < z - 0.001) ?? MIN_ZOOM)
  const zoomIn = () => setZoom((z) => ZOOMS.find((x) => x > z + 0.001) ?? MAX_ZOOM)

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-1 pb-2">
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
          <Button variant="ghost" size="iconSm" aria-label="Zoom out" title="Zoom out (or pinch on the touchpad)" onClick={zoomOut} disabled={zoom <= MIN_ZOOM + 0.001}>
            <Minus />
          </Button>
          <button
            type="button"
            onClick={toggleFit}
            className="whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] text-txt-secondary hover:bg-subtle hover:text-ink"
            aria-label={fit === 'width' ? 'Fit width (click to fit the whole page)' : 'Fit page (click to fit the width)'}
            title={fit === 'width' ? 'Switch to fit page' : 'Switch to fit width'}
          >
            {fit === 'width' ? 'Fit width' : 'Fit page'}
          </button>
          <button type="button" onClick={() => setZoom(1)} className="tabular w-12 rounded-full py-1 text-center text-[13px] hover:bg-subtle" aria-label="Reset zoom to 100%">
            {Math.round(zoom * 100)}%
          </button>
          <Button variant="ghost" size="iconSm" aria-label="Zoom in" title="Zoom in (or pinch on the touchpad)" onClick={zoomIn} disabled={zoom >= MAX_ZOOM - 0.001}>
            <Plus />
          </Button>
        </div>
      </div>
      {header}
      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-auto rounded-2xl bg-subtle scrollbar-thin"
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
    // First paint right away; re-renders (zoom) wait until the pinch pauses.
    const hasBitmap = canvas.current.width > 0 && rendered
    const timer = window.setTimeout(
      async () => {
        try {
          const page = await doc.getPage(n)
          if (cancelled || !canvas.current) return
          const dpr = Math.min(window.devicePixelRatio || 1, 2)
          const vp = page.getViewport({ scale: scale * dpr })
          // Render offscreen, then swap: the previous bitmap stays visible while the new one is drawn.
          const off = document.createElement('canvas')
          off.width = Math.floor(vp.width)
          off.height = Math.floor(vp.height)
          task = page.render({ canvas: off, viewport: vp })
          await task.promise
          const c = canvas.current
          if (cancelled || !c) return
          c.width = off.width
          c.height = off.height
          c.getContext('2d')?.drawImage(off, 0, 0)
          setRendered(true)
        } catch {
          /* cancelled render or broken page: keep the placeholder */
        }
      },
      hasBitmap ? RENDER_DELAY_MS : 0,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      task?.cancel()
    }
    // `rendered` is read only to pick the delay, it must not trigger a re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, doc, n, scale])

  // A page scrolled far away drops its canvas: draw it fresh next time.
  useEffect(() => {
    if (!near) setRendered(false)
  }, [near])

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
