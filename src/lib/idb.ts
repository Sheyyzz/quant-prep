/**
 * Tiny IndexedDB wrapper for large local files (e.g. the user's own book PDF).
 * Files stored here never leave the browser and are not part of the JSON export.
 */
const DB_NAME = 'quant-prep'
const STORE = 'files'

export const BOOK_PDF_KEY = (bookId: string) => `quant-prep:book:${bookId}`

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB is not available in this browser.'))
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode)
      const req = fn(t.objectStore(STORE))
      t.oncomplete = () => resolve(req.result)
      t.onerror = () => reject(t.error ?? req.error)
      t.onabort = () => reject(t.error ?? new Error('Transaction aborted'))
    })
  } finally {
    db.close()
  }
}

export async function getFile(key: string): Promise<Blob | undefined> {
  return (await tx<Blob | undefined>('readonly', (s) => s.get(key) as IDBRequest<Blob | undefined>)) ?? undefined
}

export function putFile(key: string, blob: Blob): Promise<IDBValidKey> {
  return tx('readwrite', (s) => s.put(blob, key))
}

export function deleteFile(key: string): Promise<undefined> {
  return tx('readwrite', (s) => s.delete(key))
}

export function clearFiles(): Promise<undefined> {
  return tx('readwrite', (s) => s.clear())
}
