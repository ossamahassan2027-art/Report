import {
  ImportedLogosConfig,
  WorkspaceAttachmentItem,
} from '../types/certificates';

const LS_IMPORTED_LOGOS_KEY = 'shamel_imported_logos_v1';
const LS_ATTACHMENTS_FALLBACK_KEY = 'shamel_attachments_fallback_v1';
const IDB_DB_NAME = 'shamel_attachments_db';
const IDB_STORE_NAME = 'attachments';

export const LOGOS_CHANGED_EVENT = 'shamel-logos-changed';

export const EMPTY_IMPORTED_LOGOS: ImportedLogosConfig = {
  rightLogoDataUrl: '',
  leftLogoDataUrl: '',
  rightLogoOriginalUrl: '',
  leftLogoOriginalUrl: '',
  updatedAt: '',
};

export function loadImportedLogos(): ImportedLogosConfig {
  try {
    const raw = localStorage.getItem(LS_IMPORTED_LOGOS_KEY);
    if (!raw) return { ...EMPTY_IMPORTED_LOGOS };
    const parsed = JSON.parse(raw) as Partial<ImportedLogosConfig>;
    return {
      rightLogoDataUrl:
        typeof parsed.rightLogoDataUrl === 'string' ? parsed.rightLogoDataUrl : '',
      leftLogoDataUrl:
        typeof parsed.leftLogoDataUrl === 'string' ? parsed.leftLogoDataUrl : '',
      rightLogoOriginalUrl:
        typeof parsed.rightLogoOriginalUrl === 'string'
          ? parsed.rightLogoOriginalUrl
          : '',
      leftLogoOriginalUrl:
        typeof parsed.leftLogoOriginalUrl === 'string'
          ? parsed.leftLogoOriginalUrl
          : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { ...EMPTY_IMPORTED_LOGOS };
  }
}

export function saveImportedLogos(cfg: ImportedLogosConfig): ImportedLogosConfig {
  const next: ImportedLogosConfig = {
    ...cfg,
    updatedAt: new Date().toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
  try {
    localStorage.setItem(LS_IMPORTED_LOGOS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(LOGOS_CHANGED_EVENT, { detail: next }));
  } catch {
    // ignore storage quota errors cleanly
  }
  return next;
}

export function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectAttachmentKind(
  fileName: string,
  mimeType: string
): WorkspaceAttachmentItem['kind'] {
  const lower = fileName.toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (
    mimeType.startsWith('image/') ||
    /\.(png|jpe?g|svg|webp|gif|bmp)$/i.test(lower)
  ) {
    return 'image';
  }
  if (/\.(docx?|rtf)$/i.test(lower) || mimeType.includes('word')) return 'word';
  if (/\.(xlsx?|csv)$/i.test(lower) || mimeType.includes('sheet') || mimeType.includes('excel')) {
    return 'excel';
  }
  return 'other';
}

function openAttachmentsIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IDB'));
  });
}

function readFallbackAttachments(): WorkspaceAttachmentItem[] {
  try {
    const raw = localStorage.getItem(LS_ATTACHMENTS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackAttachments(items: WorkspaceAttachmentItem[]): void {
  try {
    localStorage.setItem(LS_ATTACHMENTS_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors when large PDFs/images live in IndexedDB
  }
}

export async function loadWorkspaceAttachments(): Promise<
  WorkspaceAttachmentItem[]
> {
  try {
    const db = await openAttachmentsIdb();
    return await new Promise<WorkspaceAttachmentItem[]>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result)
          ? (req.result as WorkspaceAttachmentItem[])
          : [];
        const sorted = list.sort((a, b) => (a.id < b.id ? 1 : -1));
        resolve(sorted.length > 0 ? sorted : readFallbackAttachments());
      };
      req.onerror = () => resolve(readFallbackAttachments());
    });
  } catch {
    return readFallbackAttachments();
  }
}

export async function saveWorkspaceAttachment(
  item: WorkspaceAttachmentItem
): Promise<WorkspaceAttachmentItem[]> {
  try {
    const db = await openAttachmentsIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = readFallbackAttachments();
    writeFallbackAttachments([item, ...current.filter((x) => x.id !== item.id)]);
  }
  return loadWorkspaceAttachments();
}

export async function deleteWorkspaceAttachment(
  id: string
): Promise<WorkspaceAttachmentItem[]> {
  try {
    const db = await openAttachmentsIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  const current = readFallbackAttachments();
  writeFallbackAttachments(current.filter((x) => x.id !== id));
  return loadWorkspaceAttachments();
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة محتوى الملف'));
      }
    };
    reader.onerror = () => reject(new Error('فشل تحميل الملف'));
    reader.readAsDataURL(file);
  });
}
