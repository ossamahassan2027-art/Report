import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Paperclip,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { WorkspaceAttachmentItem } from '../types/certificates';
import {
  deleteWorkspaceAttachment,
  detectAttachmentKind,
  fileToDataUrl,
  formatBytesReadable,
  loadWorkspaceAttachments,
  saveWorkspaceAttachment,
} from '../utils/logosAndAttachments';
import {
  SmartImageEnhancerModal,
  SmartImageEnhancerTarget,
} from './SmartImageEnhancerModal';

interface AttachmentsManagerModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const AttachmentsManagerModal: React.FC<AttachmentsManagerModalProps> = ({
  open,
  onClose,
  onNotify,
}) => {
  const [items, setItems] = useState<WorkspaceAttachmentItem[]>([]);
  const [viewingItem, setViewingItem] = useState<WorkspaceAttachmentItem | null>(null);
  const [parsedDocPreview, setParsedDocPreview] = useState<string>('');
  const [enhancerItem, setEnhancerItem] = useState<WorkspaceAttachmentItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    loadWorkspaceAttachments().then(setItems);
  }, [open]);

  if (!open) return null;

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const f of Array.from(files)) {
      try {
        const dataUrl = await fileToDataUrl(f);
        const kind = detectAttachmentKind(f.name, f.type);
        const item: WorkspaceAttachmentItem = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          mimeType: f.type || 'application/octet-stream',
          sizeBytes: f.size,
          uploadedAt: new Date().toLocaleString('ar-EG', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          }),
          kind,
          dataUrl,
          originalDataUrl: kind === 'image' ? dataUrl : undefined,
        };
        const updated = await saveWorkspaceAttachment(item);
        setItems(updated);
        onNotify(`تم حفظ المرفق «${f.name}» بنجاح ✓`);
      } catch {
        onNotify(`تعذر حفظ الملف «${f.name}»`);
      }
    }
  };

  const handleViewItem = async (item: WorkspaceAttachmentItem) => {
    setViewingItem(item);
    setParsedDocPreview('');
    if (item.kind === 'word' || item.kind === 'excel') {
      try {
        const res = await fetch(item.dataUrl);
        const buf = await res.arrayBuffer();
        if (item.kind === 'word') {
          const extracted = await mammoth.extractRawText({ arrayBuffer: buf });
          setParsedDocPreview(extracted.value || 'الملف فارغ أو لا يحتوي على نص قابل للعرض.');
        } else {
          const wb = XLSX.read(buf, { type: 'array' });
          const first = wb.SheetNames[0];
          if (first) {
            const csv = XLSX.utils.sheet_to_csv(wb.Sheets[first]);
            setParsedDocPreview(csv || 'جدول Excel فارغ.');
          }
        }
      } catch {
        setParsedDocPreview('تعذر استعراض محتوى هذا المستند داخل المتصفح — يمكنك تحميله مباشرة.');
      }
    }
  };

  const handleDownloadItem = (item: WorkspaceAttachmentItem) => {
    const a = document.createElement('a');
    a.href = item.dataUrl;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify(`بدأ تحميل «${item.name}» ✓`);
  };

  const enhancerTarget: SmartImageEnhancerTarget | null = enhancerItem
    ? {
        label: `صورة مرفقة: ${enhancerItem.name}`,
        currentDataUrl: enhancerItem.dataUrl,
        originalDataUrl: enhancerItem.originalDataUrl,
      }
    : null;

  return (
    <>
      <SmartImageEnhancerModal
        open={Boolean(enhancerItem)}
        target={enhancerTarget}
        onClose={() => setEnhancerItem(null)}
        onSaveEnhanced={async (enhanced, orig) => {
          if (!enhancerItem) return;
          const updatedItem: WorkspaceAttachmentItem = {
            ...enhancerItem,
            dataUrl: enhanced,
            originalDataUrl: orig,
          };
          const list = await saveWorkspaceAttachment(updatedItem);
          setItems(list);
          if (viewingItem?.id === updatedItem.id) setViewingItem(updatedItem);
          onNotify(`تم حفظ النسخة المحسنة للمرفق «${updatedItem.name}» ✓`);
        }}
        onRestoreOriginal={async (orig) => {
          if (!enhancerItem) return;
          const restored: WorkspaceAttachmentItem = {
            ...enhancerItem,
            dataUrl: orig,
          };
          const list = await saveWorkspaceAttachment(restored);
          setItems(list);
          if (viewingItem?.id === restored.id) setViewingItem(restored);
          onNotify(`تمت استعادة الصورة الأصلية للمرفق «${restored.name}»`);
        }}
      />

      <div
        dir="rtl"
        onClick={onClose}
        className="no-print fixed inset-0 z-[100] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3"
        role="dialog"
        aria-modal="true"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 bg-[#0A1633] text-white">
            <div className="flex items-center gap-2">
              <Paperclip className="w-5 h-5 text-[#FACC15]" />
              <div>
                <h3 className="m-0 text-sm font-bold">
                  قسم المرفقات والملفات الدائمة ({items.length})
                </h3>
                <p className="m-0 text-[11px] text-[#CBD5E1]">
                  يدعم PDF / الصور / Word / Excel — تُحفظ الملفات تلقائياً في المتصفح ولا تضيع عند تحديث الصفحة
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.csv"
            className="hidden"
            onChange={(e) => {
              handleUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {/* Body */}
          <div className="p-4 md:p-5 space-y-4 overflow-y-auto text-xs bg-[#F8FAFC] flex-1">
            <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[#1E3A8A] text-sm">
                  رفع مرفقات جديدة (PDF · صور · Word · Excel)
                </div>
                <div className="text-[11px] text-[#475569]">
                  يُظهر كل ملف باسمه وحجمه وتاريخ رفعه مع العرض والتحميل والحذف والتحسين الذكي للصور
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Upload className="w-4 h-4" />
                <span>رفع ملف / مرفق</span>
              </button>
            </div>

            {items.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-[#CBD5E1] bg-white text-[#64748B]">
                لا توجد مرفقات مرفوعة بعد — اضغط «رفع ملف / مرفق» لإضافة PDF أو صور أو Word أو Excel.
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                        {item.kind === 'image' ? (
                          <img
                            src={item.dataUrl}
                            alt={item.name}
                            className="w-full h-full object-cover rounded-lg"
                          />
                        ) : item.kind === 'excel' ? (
                          <FileSpreadsheet className="w-5 h-5 text-[#059669]" />
                        ) : item.kind === 'pdf' ? (
                          <FileText className="w-5 h-5 text-[#DC2626]" />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-[#2563EB]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#64748B] flex flex-wrap items-center gap-2">
                          <span>الحجم: {formatBytesReadable(item.sizeBytes)}</span>
                          <span>·</span>
                          <span>تاريخ الرفع: {item.uploadedAt}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.kind === 'image' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEnhancerItem(item)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>تحسين ذكي</span>
                          </button>
                          {item.originalDataUrl &&
                            item.originalDataUrl !== item.dataUrl && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const restored: WorkspaceAttachmentItem = {
                                    ...item,
                                    dataUrl: item.originalDataUrl!,
                                  };
                                  setItems(await saveWorkspaceAttachment(restored));
                                  onNotify(`تمت استعادة الأصل للمرفق «${item.name}»`);
                                }}
                                className="min-h-[34px] px-2 rounded-lg bg-[#FEF3C7] text-[#92400E] font-bold inline-flex items-center gap-1 cursor-pointer"
                                title="استعادة الأصل"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleViewItem(item)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>عرض</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadItem(item)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = await deleteWorkspaceAttachment(item.id);
                          setItems(updated);
                          if (viewingItem?.id === item.id) setViewingItem(null);
                          onNotify(`تم حذف المرفق «${item.name}»`);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inline Preview Box */}
            {viewingItem && (
              <div className="bg-white border-2 border-[#2563EB] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                  <span className="font-bold text-[#1E3A8A]">
                    معاينة المرفق: {viewingItem.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewingItem(null)}
                    className="px-2 py-1 rounded bg-[#F1F5F9] font-bold cursor-pointer"
                  >
                    إغلاق المعاينة
                  </button>
                </div>

                {viewingItem.kind === 'image' ? (
                  <div className="max-h-[360px] flex items-center justify-center bg-[#F8FAFC] p-2 rounded-lg overflow-auto">
                    <img
                      src={viewingItem.dataUrl}
                      alt={viewingItem.name}
                      className="max-w-full max-h-[340px] object-contain"
                    />
                  </div>
                ) : viewingItem.kind === 'pdf' ? (
                  <iframe
                    src={viewingItem.dataUrl}
                    title={viewingItem.name}
                    className="w-full h-[380px] rounded-lg border border-[#CBD5E1]"
                  />
                ) : (
                  <pre className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg max-h-[280px] overflow-auto whitespace-pre-wrap text-[11.5px] font-sans">
                    {parsedDocPreview || 'جاري استخراج المحتوى...'}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
