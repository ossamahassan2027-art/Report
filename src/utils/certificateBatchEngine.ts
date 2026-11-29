import {
  AlignmentType,
  Document,
  Packer,
  PageBreak,
  PageOrientation,
  Paragraph,
  TextRun,
} from 'docx';
import { safeToJpeg, safeToPng } from './safeHtmlToImage';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import * as XLSX from 'xlsx';
import {
  CertBatchRegistryEntry,
  CertificateKind,
  CertificateTemplateDef,
  CertRecipientRow,
  CertWorkflowSnapshot,
} from '../types/certificates';
import { normalizeArabicTextStrict } from './cvSmartSuite';

if (typeof pdfWorkerUrl === 'string' && pdfWorkerUrl.length > 0) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

const LS_CUSTOM_CERT_TEMPLATES_KEY = 'shamel_custom_cert_templates_v1';
const LS_CERT_BATCH_REGISTRY_KEY = 'shamel_cert_batch_registry_v1';
const LS_CERT_FAVORITE_IDS_KEY = 'shamel_cert_favorite_ids_v1';
const LS_CERT_WORKFLOW_SNAPSHOT_KEY = 'shamel_cert_workflow_snapshot_v2';

export function validateRecipientRow(row: CertRecipientRow): CertRecipientRow {
  const issues: string[] = [];
  if (!row.fullName.trim() || row.fullName.includes('[ غير موجود ]')) {
    issues.push('الاسم ناقص');
  }
  if (!row.dateStr.trim() || row.dateStr.includes('[ غير موجود ]')) {
    issues.push('التاريخ ناقص');
  }
  return {
    ...row,
    issues,
    status: issues.length === 0 ? 'valid' : 'incomplete',
  };
}

export function validateRecipientsBatch(rows: CertRecipientRow[]): {
  rows: CertRecipientRow[];
  readyCount: number;
  missingCount: number;
  summaryBadge: string;
} {
  const validated = rows.map(validateRecipientRow);
  const readyCount = validated.filter((r) => r.status === 'valid').length;
  const missingCount = validated.length - readyCount;
  const summaryBadge =
    missingCount === 0
      ? `جاهز ${readyCount} ✅ — جميع البيانات مكتملة`
      : `جاهز ${readyCount} ✅، ناقص ${missingCount} ⚠️`;
  return {
    rows: validated,
    readyCount,
    missingCount,
    summaryBadge,
  };
}

function pickCellValue(
  record: Record<string, unknown>,
  candidates: string[]
): string {
  const keys = Object.keys(record);
  for (const cand of candidates) {
    const exact = keys.find(
      (k) => k.trim().toLowerCase() === cand.toLowerCase()
    );
    if (exact !== undefined) {
      const val = String(record[exact] ?? '').trim();
      if (val) return val;
    }
  }
  for (const cand of candidates) {
    const partial = keys.find((k) =>
      k.trim().toLowerCase().includes(cand.toLowerCase())
    );
    if (partial !== undefined) {
      const val = String(record[partial] ?? '').trim();
      if (val) return val;
    }
  }
  return '';
}

export async function parseRecipientsFromExcelFile(
  file: File,
  fallbackRole = 'أخصائي تأهيل وتخاطب',
  fallbackDate = '2026/05/01'
): Promise<CertRecipientRow[]> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  const mapped: CertRecipientRow[] = jsonRows
    .map((rec, idx) => {
      const titlePrefix = pickCellValue(rec, [
        'اللقب',
        'لقب',
        'الصفة',
        'Title',
        'titlePrefix',
        'Prefix',
      ]);
      const fullName = pickCellValue(rec, [
        'الاسم الكامل',
        'الاسم',
        'اسم المتدرب',
        'اسم الموظف',
        'اسم الطالب',
        'Full Name',
        'fullName',
        'Name',
        'name',
      ]);
      const roleOrCourse =
        pickCellValue(rec, [
          'الوظيفة / الدورة',
          'الوظيفة',
          'الدورة',
          'البرنامج',
          'المسمى الوظيفي',
          'التخصص',
          'Role',
          'Course',
          'roleOrCourse',
        ]) || fallbackRole;
      const grade =
        pickCellValue(rec, ['التقدير', 'الدرجة', 'Grade', 'grade']) || 'امتياز';
      const dateStr =
        pickCellValue(rec, [
          'التاريخ',
          'تاريخ الإصدار',
          'تاريخ البداية',
          'Date',
          'dateStr',
          'date',
        ]) || fallbackDate;
      const phone = pickCellValue(rec, [
        'الهاتف',
        'واتساب',
        'رقم الجوال',
        'الجوال',
        'Phone',
        'WhatsApp',
        'phone',
      ]);
      const branch = pickCellValue(rec, [
        'الفرع',
        'فرع',
        'مركز شباب',
        'المركز التابع',
        'Branch',
        'branch',
      ]);
      const notes = pickCellValue(rec, ['ملاحظات', 'ملاحظة', 'Notes', 'notes']);
      const serial =
        pickCellValue(rec, [
          'رقم الشهادة',
          'الرقم التسلسلي',
          'Serial',
          'serial',
        ]) || `CERT-2026-${String(idx + 1).padStart(3, '0')}`;

      return validateRecipientRow({
        id: `rec-xl-${Date.now()}-${idx}`,
        serial,
        titlePrefix,
        fullName,
        roleOrCourse,
        branch,
        grade,
        dateStr,
        phone,
        notes,
        status: 'valid',
        issues: [],
      });
    })
    .filter(
      (r) =>
        Boolean(r.fullName.trim()) ||
        Boolean(r.phone.trim()) ||
        Boolean(r.roleOrCourse.trim())
    );

  return mapped;
}

export async function parseRecipientsFromAnyFile(
  file: File,
  fallbackRole = 'أخصائي تأهيل وتخاطب',
  fallbackDate = '2026/05/01'
): Promise<CertRecipientRow[]> {
  const lower = file.name.toLowerCase();
  if (/\.(xlsx|xls|csv)$/i.test(lower)) {
    return parseRecipientsFromExcelFile(file, fallbackRole, fallbackDate);
  }
  if (lower.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    return parseRecipientsFromSmartText(res.value || '', fallbackRole, fallbackDate);
  }
  if (lower.endsWith('.pdf')) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjsLib.getDocument({ data: buf }).promise;
    const chunks: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const pageLines = tc.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      chunks.push(pageLines);
    }
    return parseRecipientsFromSmartText(
      chunks.join('\n'),
      fallbackRole,
      fallbackDate
    );
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type === 'text/plain') {
    const text = await file.text();
    return parseRecipientsFromSmartText(text, fallbackRole, fallbackDate);
  }
  throw new Error(
    'صيغة الملف غير مدعومة للاستيراد. الصيغ المدعومة: Excel (.xlsx/.csv)، Word (.docx)، PDF، أو نص (.txt).'
  );
}

export function parseRecipientsFromSmartText(
  rawText: string,
  fallbackRole = 'أخصائي تأهيل وتخاطب',
  fallbackDate = '2026/05/01'
): CertRecipientRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines
    .filter(
      (line) =>
        !/^(?:الاسم(?:\s+الكامل)?|م|#|name|full\s*name|serial)(?:\s*(?:\||\-|،|,|\t)|$)/i.test(
          line.replace(/^\d+[.\-)\s]+/, '')
        )
    )
    .map((line, idx) => {
      let working = line.replace(/^[\d٠-٩]+[.\-)\s]+/, '').trim();

      // Extract phone
      let phone = '';
      const phoneMatch = working.match(/(?:\+?2?0)?01[0-9]{9}|\+?\d{10,14}/);
      if (phoneMatch) {
        phone = phoneMatch[0].trim();
        working = working.replace(phoneMatch[0], ' ').trim();
      }

      // Extract date
      let dateStr = fallbackDate;
      const dateMatch = working.match(/\b\d{1,4}[\/\-]\d{1,2}[\/\-]\d{1,4}\b/);
      if (dateMatch) {
        dateStr = dateMatch[0].trim();
        working = working.replace(dateMatch[0], ' ').trim();
      }

      // Extract serial
      let serial = `CERT-2026-${String(idx + 1).padStart(3, '0')}`;
      const serialMatch = working.match(/\bCERT-[A-Z0-9\-]+\b/i);
      if (serialMatch) {
        serial = serialMatch[0].toUpperCase();
        working = working.replace(serialMatch[0], ' ').trim();
      }

      const parts = working
        .split(/\s*(?:\||—|–|-|،|,|\t)\s*/)
        .map((p) => p.trim())
        .filter(Boolean);

      const fullName = parts[0] || working.trim();
      const roleOrCourse = parts[1] || fallbackRole;
      const thirdPart = parts[2] || '';
      const isGradeLike = /^(?:امتياز|ممتاز|جيد\s*جداً?|جيد|مقبول|ناجح)$/i.test(thirdPart);
      const grade = isGradeLike ? thirdPart : 'امتياز';
      const branch = !isGradeLike && thirdPart ? thirdPart : parts[4] || '';
      const notes = parts[3] || '';

      return validateRecipientRow({
        id: `rec-txt-${Date.now()}-${idx}`,
        serial,
        fullName,
        roleOrCourse,
        branch,
        grade,
        dateStr,
        phone,
        notes,
        status: 'valid',
        issues: [],
      });
    });
}

export function smartFixRecipientNames(
  rows: CertRecipientRow[]
): CertRecipientRow[] {
  return rows.map((row) => {
    const cleanedName = normalizeArabicTextStrict(
      row.fullName
        .replace(/[^\u0600-\u06FFa-zA-Z\s/]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
    const cleanedRole = normalizeArabicTextStrict(row.roleOrCourse);
    const cleanedGrade = normalizeArabicTextStrict(row.grade || 'امتياز');
    return validateRecipientRow({
      ...row,
      fullName: cleanedName,
      roleOrCourse: cleanedRole,
      grade: cleanedGrade,
    });
  });
}

export function smartAutoFixBatch(
  rows: CertRecipientRow[],
  fallbackDate = '2026/05/01',
  fallbackRole = 'أخصائي تأهيل وتخاطب'
): {
  rows: CertRecipientRow[];
  fixedCount: number;
  duplicateCount: number;
} {
  let fixedCount = 0;
  let duplicateCount = 0;
  const seenNames = new Map<string, number>();

  const next = rows.map((row, idx) => {
    const origName = row.fullName;
    const cleanedName = normalizeArabicTextStrict(
      (row.fullName || '')
        .replace(/[^\u0600-\u06FFa-zA-Z\s/]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
    const cleanedRole =
      normalizeArabicTextStrict((row.roleOrCourse || '').trim()) || fallbackRole;
    const cleanedGrade =
      normalizeArabicTextStrict((row.grade || '').trim()) || 'امتياز';
    const cleanedDate = (row.dateStr || '').trim() || fallbackDate;
    const serial = (row.serial || '').trim() || `CERT-2026-${String(idx + 1).padStart(3, '0')}`;

    const normKey = cleanedName.toLowerCase();
    let notes = row.notes || '';
    if (normKey) {
      const prevCount = seenNames.get(normKey) || 0;
      seenNames.set(normKey, prevCount + 1);
      if (prevCount >= 1) {
        duplicateCount++;
        if (!notes.includes('مكرر')) {
          notes = notes ? `${notes} · اسم مكرر` : '⚠️ اسم مكرر';
        }
      }
    }

    if (
      cleanedName !== origName ||
      cleanedRole !== row.roleOrCourse ||
      cleanedGrade !== row.grade ||
      cleanedDate !== row.dateStr ||
      serial !== row.serial
    ) {
      fixedCount++;
    }

    return validateRecipientRow({
      ...row,
      fullName: cleanedName,
      roleOrCourse: cleanedRole,
      grade: cleanedGrade,
      dateStr: cleanedDate,
      serial,
      notes,
    });
  });

  return { rows: next, fixedCount, duplicateCount };
}

export function unifyBatchDates(
  rows: CertRecipientRow[],
  dateStr: string
): CertRecipientRow[] {
  const clean = dateStr.trim();
  if (!clean) return rows;
  return rows.map((row) =>
    validateRecipientRow({
      ...row,
      dateStr: clean,
    })
  );
}

export function unifyBatchGrades(
  rows: CertRecipientRow[],
  grade: string
): CertRecipientRow[] {
  const clean = grade.trim();
  if (!clean) return rows;
  return rows.map((row) =>
    validateRecipientRow({
      ...row,
      grade: clean,
    })
  );
}

export function assignBatchSerials(
  rows: CertRecipientRow[],
  prefix = 'CERT-2026'
): CertRecipientRow[] {
  return rows.map((row, idx) =>
    validateRecipientRow({
      ...row,
      serial: `${prefix}-${String(idx + 1).padStart(3, '0')}`,
    })
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeFilenameSegment(raw: string): string {
  return (raw || 'مستلم')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatRecipientDisplayName(rec: CertRecipientRow): string {
  const cleanName = (rec.fullName || '').trim();
  const prefix = (rec.titlePrefix || '').trim();
  if (!prefix) return cleanName;
  return `${prefix} ${cleanName}`.trim();
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export async function exportSingleCertificateFile(
  cardElement: HTMLElement,
  recipient: CertRecipientRow,
  kind: CertificateKind,
  format: 'pdf' | 'png' | 'jpg',
  onProgress?: (percent: number, label: string) => void
): Promise<string> {
  const displayName = formatRecipientDisplayName(recipient) || recipient.fullName;
  const datePart = sanitizeFilenameSegment(recipient.dateStr || '');
  const personDateBase = datePart
    ? `${sanitizeFilenameSegment(displayName)} - ${datePart}`
    : sanitizeFilenameSegment(displayName);
  const docPrefix = kind === 'statement' ? 'إفادة' : 'شهادة';

  onProgress?.(20, 'جاري التصدير... 20%');
  await yieldToBrowser();

  if (format === 'png') {
    const dataUrl = await safeToPng(cardElement, {
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
    onProgress?.(85, 'جاري التصدير... 85%');
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const filename = `${personDateBase}.png`;
    triggerBlobDownload(blob, filename);
    onProgress?.(100, 'جاري التصدير... 100%');
    return filename;
  }

  if (format === 'jpg') {
    const dataUrl = await safeToJpeg(cardElement, {
      pixelRatio: 2.5,
      quality: 0.93,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
    onProgress?.(85, 'جاري التصدير... 85%');
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const filename = `${personDateBase}.jpg`;
    triggerBlobDownload(blob, filename);
    onProgress?.(100, 'جاري التصدير... 100%');
    return filename;
  }

  const dataUrl = await safeToJpeg(cardElement, {
    pixelRatio: 2.0,
    quality: 0.9,
    backgroundColor: '#ffffff',
    cacheBust: true,
  });
  onProgress?.(75, 'جاري التصدير... 75%');
  await yieldToBrowser();

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [1123, 794],
    hotfixes: ['px_scaling'],
    compress: true,
  });
  pdf.addImage(dataUrl, 'JPEG', 0, 0, 1123, 794, undefined, 'FAST');
  const filename = `${docPrefix} - ${personDateBase}.pdf`;
  pdf.save(filename);
  onProgress?.(100, 'جاري التصدير... 100%');
  return filename;
}

export async function exportBatchSinglePdf(
  cardElements: HTMLElement[],
  filename: string,
  onProgress?: (percent: number, label: string) => void
): Promise<void> {
  if (cardElements.length === 0) return;
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [1123, 794],
    hotfixes: ['px_scaling'],
    compress: true,
  });

  const total = cardElements.length;
  onProgress?.(5, `جاري التصدير... 5% (0/${total})`);
  await yieldToBrowser();

  for (let i = 0; i < total; i++) {
    const el = cardElements[i];
    // High-efficiency compressed JPEG avoids freezing & drops 25-page PDF size by ~85%
    const dataUrl = await safeToJpeg(el, {
      pixelRatio: 1.75,
      quality: 0.88,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
    if (i > 0) {
      pdf.addPage([1123, 794], 'landscape');
    }
    pdf.addImage(dataUrl, 'JPEG', 0, 0, 1123, 794, undefined, 'FAST');

    const pct = Math.min(95, Math.max(10, Math.round(((i + 1) / total) * 90) + 5));
    onProgress?.(pct, `جاري التصدير... ${pct}% (${i + 1}/${total})`);
    await yieldToBrowser();
  }

  pdf.save(filename);
  onProgress?.(100, `جاري التصدير... 100%`);
}

export async function exportBatchZipPdfs(
  items: {
    el: HTMLElement;
    recipient: CertRecipientRow;
    kind: CertificateKind;
  }[],
  zipFilename: string,
  onProgress?: (percent: number, label: string) => void
): Promise<void> {
  if (items.length === 0) return;
  const zip = new JSZip();
  const usedNames = new Map<string, number>();
  const total = items.length;
  onProgress?.(5, `جاري التصدير... 5%`);

  for (let i = 0; i < total; i++) {
    const item = items[i];
    const dataUrl = await safeToJpeg(item.el, {
      pixelRatio: 1.75,
      quality: 0.88,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'px',
      format: [1123, 794],
      hotfixes: ['px_scaling'],
      compress: true,
    });
    pdf.addImage(dataUrl, 'JPEG', 0, 0, 1123, 794, undefined, 'FAST');
    const arrayBuf = pdf.output('arraybuffer');

    const prefix = item.kind === 'statement' ? 'إفادة' : 'شهادة';
    const baseName = `${prefix} - ${sanitizeFilenameSegment(formatRecipientDisplayName(item.recipient))}`;
    const count = (usedNames.get(baseName) || 0) + 1;
    usedNames.set(baseName, count);
    const finalPdfName = count > 1 ? `${baseName} (${count}).pdf` : `${baseName}.pdf`;
    zip.file(finalPdfName, arrayBuf);

    const pct = Math.min(92, Math.round(((i + 1) / total) * 85) + 5);
    onProgress?.(pct, `جاري التصدير... ${pct}% (${i + 1}/${total})`);
    await yieldToBrowser();
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, zipFilename);
  onProgress?.(100, 'جاري التصدير... 100%');
}

export async function exportBatchPngsZip(
  items: {
    el: HTMLElement;
    recipient: CertRecipientRow;
    kind: CertificateKind;
  }[],
  zipFilename: string,
  onProgress?: (percent: number, label: string) => void
): Promise<void> {
  if (items.length === 0) return;
  const zip = new JSZip();
  const usedNames = new Map<string, number>();
  const total = items.length;
  onProgress?.(5, `جاري التصدير... 5%`);

  for (let i = 0; i < total; i++) {
    const item = items[i];
    const dataUrl = await safeToPng(item.el, {
      pixelRatio: 2.25,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
    const base64Data = dataUrl.split(',')[1] || '';
    const datePart = sanitizeFilenameSegment(item.recipient.dateStr || '');
    const dispName = sanitizeFilenameSegment(formatRecipientDisplayName(item.recipient));
    const baseName = datePart ? `${dispName} - ${datePart}` : dispName;
    const count = (usedNames.get(baseName) || 0) + 1;
    usedNames.set(baseName, count);
    const finalPngName = count > 1 ? `${baseName} (${count}).png` : `${baseName}.png`;
    zip.file(finalPngName, base64Data, { base64: true });

    const pct = Math.min(92, Math.round(((i + 1) / total) * 85) + 5);
    onProgress?.(pct, `جاري التصدير... ${pct}% (${i + 1}/${total})`);
    await yieldToBrowser();
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, zipFilename);
  onProgress?.(100, 'جاري التصدير... 100%');
}

export function exportBatchExcel(
  recipients: CertRecipientRow[],
  filename: string
): void {
  const rows = recipients.map((rec, idx) => ({
    م: idx + 1,
    اللقب: rec.titlePrefix || '',
    الاسم: rec.fullName,
    'الاسم الكامل': formatRecipientDisplayName(rec),
    'الوظيفة / الدورة': rec.roleOrCourse,
    الفرع: rec.branch || '',
    التقدير: rec.grade || '',
    التاريخ: rec.dateStr,
    'رقم الشهادة': rec.serial,
    ملاحظات: rec.notes || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 30 },
    { wch: 34 },
    { wch: 30 },
    { wch: 22 },
    { wch: 12 },
    { wch: 22 },
    { wch: 18 },
    { wch: 20 },
  ];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, 'الشهادات والإفادات');
  XLSX.writeFile(wb, filename);
}

function escapeHtmlSafe(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function exportBatchStandaloneHtml(
  items: {
    el: HTMLElement;
    recipient: CertRecipientRow;
  }[],
  filename: string,
  docTitle = 'إفادات الخبرة الرسمية - مديرية الشباب والرياضة بالبحيرة',
  onProgress?: (percent: number, label: string) => void
): Promise<void> {
  if (items.length === 0) return;

  const pageImgs: { name: string; serial: string; dataUrl: string }[] = [];
  const total = items.length;
  onProgress?.(5, `جاري التصدير... 5%`);

  for (let i = 0; i < total; i++) {
    const item = items[i];
    const dataUrl = await safeToJpeg(item.el, {
      pixelRatio: 1.75,
      quality: 0.89,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
    pageImgs.push({
      name: escapeHtmlSafe(formatRecipientDisplayName(item.recipient) || 'مستلم'),
      serial: escapeHtmlSafe(item.recipient.serial || ''),
      dataUrl,
    });
    const pct = Math.min(95, Math.round(((i + 1) / total) * 88) + 5);
    onProgress?.(pct, `جاري التصدير... ${pct}% (${i + 1}/${total})`);
    await yieldToBrowser();
  }

  const pagesMarkup = pageImgs
    .map(
      (p, idx) => `
    <section class="cert-sheet" aria-label="صفحة ${idx + 1} - ${p.name}">
      <div class="screen-label no-print">#${idx + 1} — ${p.name} (${p.serial})</div>
      <img src="${p.dataUrl}" alt="${p.name}" />
    </section>`
    )
    .join('\n');

  const fullHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlSafe(docTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px 12px 48px;
      background: #e2e8f0;
      font-family: Tahoma, Arial, sans-serif;
      direction: rtl;
    }
    .toolbar {
      position: sticky;
      top: 10px;
      z-index: 20;
      max-width: 1123px;
      margin: 0 auto 18px;
      padding: 12px 16px;
      background: #0f172a;
      color: #ffffff;
      border-radius: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.25);
    }
    .toolbar h1 { margin: 0; font-size: 15px; }
    .toolbar button {
      border: 0;
      border-radius: 8px;
      padding: 9px 16px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      background: #059669;
      color: #ffffff;
    }
    .cert-sheet {
      width: 100%;
      max-width: 1123px;
      margin: 0 auto 24px;
      background: #ffffff;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
      border-radius: 8px;
      overflow: hidden;
    }
    .screen-label {
      background: #f8fafc;
      border-bottom: 1px solid #cbd5e1;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 700;
      color: #1e3a8a;
    }
    .cert-sheet img {
      display: block;
      width: 100%;
      height: auto;
    }
    @page {
      size: A4 landscape;
      margin: 0;
    }
    @media print {
      body { margin: 0; padding: 0; background: #ffffff; }
      .no-print { display: none !important; }
      .cert-sheet {
        max-width: none;
        width: 297mm;
        height: 210mm;
        margin: 0;
        border-radius: 0;
        box-shadow: none;
        page-break-after: always;
        break-after: page;
      }
      .cert-sheet:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .cert-sheet img {
        width: 297mm;
        height: 210mm;
        object-fit: fill;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <h1>${escapeHtmlSafe(docTitle)} (${pageImgs.length} شهادة مستقلة)</h1>
    <button type="button" onclick="window.print()">طباعة / حفظ كـ PDF (${pageImgs.length} صفحة)</button>
  </div>
  ${pagesMarkup}
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

export async function exportBatchWordDocx(
  recipients: CertRecipientRow[],
  template: CertificateTemplateDef,
  filename: string
): Promise<void> {
  if (recipients.length === 0) return;
  const children: Paragraph[] = [];

  recipients.forEach((rec, idx) => {
    if (idx > 0) {
      children.push(
        new Paragraph({
          children: [new PageBreak()],
        })
      );
    }

    children.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: `${template.rightEntityTitle}   —   ${template.leftEntityTitle}`,
            bold: true,
            size: 22,
            color: '1A237E',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: template.headerTitle,
            bold: true,
            size: 46,
            color: '1A237E',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: template.introLine,
            bold: true,
            size: 28,
            color: 'B71C1C',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: formatRecipientDisplayName(rec),
            bold: true,
            size: 34,
            color: '000000',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: `${template.bodyParagraphBeforeName}${
              rec.branch ? ` — التابع لمركز شباب ${rec.branch}` : ''
            }  `,
            bold: true,
            size: 24,
            color: 'B71C1C',
            rightToLeft: true,
          }),
          new TextRun({
            text:
              template.kind === 'statement'
                ? `بوظيفة: ${rec.roleOrCourse}  |  تاريخ بداية العمل: ${rec.dateStr}${
                    (rec.dateStr || '').includes('حتى') ? '' : ' حتى تاريخه'
                  }`
                : `بوظيفة / برنامج: ${rec.roleOrCourse}  |  التقدير: ${rec.grade}  |  تاريخ: ${rec.dateStr}`,
            bold: true,
            size: 24,
            color: '000000',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: template.bodyParagraphAfterRole,
            size: 22,
            color: 'B71C1C',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 },
        children: [
          new TextRun({
            text: template.closingLine,
            bold: true,
            size: 24,
            color: 'B71C1C',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.LEFT,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: `${template.signerTitle} ${template.signerName}`,
            bold: true,
            size: 26,
            color: '1A237E',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({
            text: `الرقم التسلسلي: ${rec.serial}`,
            size: 18,
            color: '475569',
            rightToLeft: true,
          }),
        ],
      })
    );
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, filename);
}

export function buildWhatsAppMessageText(
  row: CertRecipientRow,
  kind: CertificateKind
): string {
  const docLabel = kind === 'statement' ? 'إفادتك' : 'شهادتك';
  return `مبروك يا ${row.fullName}، ${docLabel} جاهزة (${row.serial}) — ${row.roleOrCourse} بتاريخ ${row.dateStr}`;
}

export function buildWhatsAppUrl(
  row: CertRecipientRow,
  kind: CertificateKind
): string {
  const msg = encodeURIComponent(buildWhatsAppMessageText(row, kind));
  let digits = (row.phone || '').replace(/[^\d]/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `2${digits}`;
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  return digits ? `https://wa.me/${digits}?text=${msg}` : `https://wa.me/?text=${msg}`;
}

export function loadSavedCustomCertTemplates(): CertificateTemplateDef[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_CERT_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomCertTemplates(list: CertificateTemplateDef[]): void {
  try {
    localStorage.setItem(LS_CUSTOM_CERT_TEMPLATES_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function loadCertBatchRegistry(): CertBatchRegistryEntry[] {
  try {
    const raw = localStorage.getItem(LS_CERT_BATCH_REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendCertBatchRegistryEntry(
  entry: CertBatchRegistryEntry
): CertBatchRegistryEntry[] {
  const existing = loadCertBatchRegistry();
  const next = [entry, ...existing.filter((e) => e.id !== entry.id)].slice(0, 40);
  try {
    localStorage.setItem(LS_CERT_BATCH_REGISTRY_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function loadCertFavoriteIds(): string[] {
  try {
    const raw = localStorage.getItem(LS_CERT_FAVORITE_IDS_KEY);
    if (!raw) return ['stmt-official-beheira'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : ['stmt-official-beheira'];
  } catch {
    return ['stmt-official-beheira'];
  }
}

export function saveCertFavoriteIds(ids: string[]): void {
  try {
    localStorage.setItem(LS_CERT_FAVORITE_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota
  }
}

export function loadCertWorkflowSnapshot(): CertWorkflowSnapshot | null {
  try {
    const raw = localStorage.getItem(LS_CERT_WORKFLOW_SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CertWorkflowSnapshot;
  } catch {
    return null;
  }
}

export function saveCertWorkflowSnapshot(snap: CertWorkflowSnapshot): void {
  try {
    localStorage.setItem(LS_CERT_WORKFLOW_SNAPSHOT_KEY, JSON.stringify(snap));
  } catch {
    // ignore quota
  }
}
