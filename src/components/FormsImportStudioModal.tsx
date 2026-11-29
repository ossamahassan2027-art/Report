import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ClipboardList,
  Download,
  FileCode2,
  FileDown,
  FileSpreadsheet,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import {
  EditableFormDocument,
  FormDesignChoice,
  FormFieldInputType,
  FormFieldItem,
} from '../types/projectWorkflow';
import { EvaluationFormEntry } from '../types/studio';
import { prepareFileForExtraction } from '../utils/cvFileParser';
import { extractRawTextLocally } from '../utils/cvLocalParser';
import {
  deleteCustomFormTemplate,
  generateGroundedFormContent,
  loadCustomFormTemplates,
  parseRawTextIntoEditableForm,
  saveCustomFormTemplate,
} from '../utils/projectContentEngine';
import {
  exportReportStandaloneHtml,
  exportReportToImage,
  exportReportToPdf,
} from '../utils/exporters';

interface FormsImportStudioModalProps {
  open: boolean;
  initialMode?: 'new' | 'import';
  buttonRadiusClass: string;
  onClose: () => void;
  onInsertFormIntoReport: (entry: EvaluationFormEntry) => void;
  onNotify: (msg: string) => void;
}

const createBlankEditableForm = (): EditableFormDocument => ({
  id: `form-${Date.now()}`,
  title: 'استمارة تقييم ومتابعة جديدة',
  subtitle: 'نموذج قابل للتعديل والاعتماد',
  categoryLabel: 'استمارة مخصصة',
  createdAt: new Date().toISOString().slice(0, 10),
  designChoice: 'changed',
  designPalette: 'classic-blue',
  isLockedTemplate: false,
  fields: [
    { id: `f-${Date.now()}-1`, label: 'الاسم الكامل', type: 'text', value: '' },
    { id: `f-${Date.now()}-2`, label: 'التاريخ', type: 'date', value: '' },
    {
      id: `f-${Date.now()}-3`,
      label: 'التقدير العام',
      type: 'select',
      value: 'جيد',
      options: ['ممتاز', 'جيد جداً', 'جيد', 'يحتاج دعم'],
    },
    { id: `f-${Date.now()}-4`, label: 'صورة مرفقة / شعار', type: 'image', value: '' },
    { id: `f-${Date.now()}-5`, label: 'توقيع الأخصائي', type: 'signature', value: '' },
  ],
  notes: '',
});

const PALETTE_STYLES: Record<
  EditableFormDocument['designPalette'],
  { border: string; headerBg: string; accent: string; softBg: string }
> = {
  'classic-blue': {
    border: '#1E3A8A',
    headerBg: '#EFF6FF',
    accent: '#1E3A8A',
    softBg: '#F8FAFC',
  },
  'calm-green': {
    border: '#14532D',
    headerBg: '#ECFDF5',
    accent: '#14532D',
    softBg: '#F6FEF9',
  },
  'warm-bronze': {
    border: '#78350F',
    headerBg: '#FAF5EE',
    accent: '#78350F',
    softBg: '#FBF9F5',
  },
};

export const FormsImportStudioModal: React.FC<FormsImportStudioModalProps> = ({
  open,
  initialMode = 'new',
  buttonRadiusClass,
  onClose,
  onInsertFormIntoReport,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const previewCardRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState<EditableFormDocument>(createBlankEditableForm);
  const [savedTemplates, setSavedTemplates] = useState<EditableFormDocument[]>([]);
  const [rawNotesInput, setRawNotesInput] = useState('');
  const [smartReviewBanner, setSmartReviewBanner] = useState<string>('');
  const [showPreSavePreview, setShowPreSavePreview] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ percent: number; label: string } | null>(
    null
  );
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setSavedTemplates(loadCustomFormTemplates());
    setErrorMsg('');
    setSmartReviewBanner('');
    if (initialMode === 'import') {
      setTimeout(() => fileRef.current?.click(), 120);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const palette = PALETTE_STYLES[form.designPalette];

  const handleImportFormFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setImporting(true);
    setImportProgress({ percent: 12, label: `جاري تحليل الاستمارة: ${file.name}` });

    try {
      const prepared = await prepareFileForExtraction(file);
      const raw = await extractRawTextLocally(prepared, (pct, label) => {
        setImportProgress({ percent: pct, label });
      });
      const parsedForm = parseRawTextIntoEditableForm(
        raw || prepared.plainText || '',
        file.name,
        prepared.previewDataUrl
      );
      setForm(parsedForm);
      setImportProgress(null);
      setShowPreSavePreview(true);
      onNotify(`تم تحويل "${file.name}" إلى استمارة مهيكلة قابلة للتعديل ✓`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر استيراد الاستمارة';
      setErrorMsg(msg);
      setImportProgress(null);
    } finally {
      setImporting(false);
    }
  };

  const handleSmartGenerateFormContent = () => {
    setErrorMsg('');
    const { updatedForm, fixesAppliedCount, warnings } = generateGroundedFormContent(
      form,
      rawNotesInput
    );
    if (warnings.length > 0) {
      setErrorMsg(warnings.join(' · '));
      return;
    }
    setForm(updatedForm);
    setShowPreSavePreview(true);
    setSmartReviewBanner(
      fixesAppliedCount > 0
        ? `تم توليد محتوى الاستمارة من بياناتك فقط + تطبيق ${fixesAppliedCount} تحسينات لغوية تلقائية قبل العرض ✓`
        : 'تم توليد محتوى الاستمارة من بياناتك فقط ومراجعته لغوياً قبل العرض ✓'
    );
    onNotify('تم توليد محتوى الاستمارة ومراجعته لغوياً ✓');
  };

  const handleSaveAsFixedTemplate = () => {
    const next = saveCustomFormTemplate(form);
    setSavedTemplates(next);
    setForm((p) => ({ ...p, isLockedTemplate: true }));
    onNotify(`تم حفظ "${form.title}" كقالب ثابت قابل لإعادة الاستخدام ✓`);
  };

  const handleAddField = (type: FormFieldInputType = 'text') => {
    const newField: FormFieldItem = {
      id: `fld-${Date.now()}`,
      label:
        type === 'date'
          ? 'تاريخ إضافي'
          : type === 'select'
          ? 'قائمة اختيار'
          : type === 'signature'
          ? 'التوقيع'
          : type === 'image'
          ? 'صورة مرفقة'
          : 'حقل نصي جديد',
      type,
      value: '',
      options: type === 'select' ? ['خيار 1', 'خيار 2', 'خيار 3'] : undefined,
    };
    setForm((p) => ({ ...p, fields: [...p.fields, newField] }));
  };

  const handleFieldImageUpload = (fieldId: string, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((p) => ({
          ...p,
          fields: p.fields.map((f) =>
            f.id === fieldId ? { ...f, imageDataUrl: reader.result as string, value: file.name } : f
          ),
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportFormWord = async () => {
    setExporting(true);
    try {
      const children: Paragraph[] = [
        new Paragraph({
          bidirectional: true,
          heading: HeadingLevel.HEADING_1,
          children: [new TextRun({ text: form.title, bold: true, size: 30, rightToLeft: true })],
        }),
        new Paragraph({
          bidirectional: true,
          children: [new TextRun({ text: form.subtitle, size: 22, rightToLeft: true })],
        }),
        ...form.fields.map(
          (fld) =>
            new Paragraph({
              bidirectional: true,
              spacing: { before: 120, after: 80 },
              children: [
                new TextRun({
                  text: `${fld.label}: `,
                  bold: true,
                  size: 22,
                  rightToLeft: true,
                }),
                new TextRun({
                  text: fld.value || '[ ... ]',
                  size: 22,
                  rightToLeft: true,
                }),
              ],
            })
        ),
      ];
      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${form.title || 'form'}.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('تم تصدير الاستمارة بصيغة Word ✓');
    } catch {
      setErrorMsg('تعذر تصدير الاستمارة إلى Word.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportFormExcel = () => {
    try {
      const rows = [
        ['عنوان الاستمارة', form.title],
        ['التاريخ', form.createdAt],
        ['الحقل', 'القيمة', 'النوع'],
        ...form.fields.map((f) => [f.label, f.value || '[ ... ]', f.type]),
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'الاستمارة');
      const arr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([arr], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${form.title || 'form'}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('تم تصدير الاستمارة بصيغة Excel ✓');
    } catch {
      setErrorMsg('تعذر تصدير الاستمارة إلى Excel.');
    }
  };

  const handleExportPreviewVisual = async (kind: 'pdf' | 'png' | 'jpg' | 'html') => {
    const node = previewCardRef.current;
    if (!node) return;
    setExporting(true);
    setErrorMsg('');
    try {
      if (kind === 'pdf') {
        await exportReportToPdf([node], form.title, form.createdAt);
      } else if (kind === 'png' || kind === 'jpg') {
        await exportReportToImage([node], form.title, form.createdAt, kind);
      } else {
        await exportReportStandaloneHtml([node], form.title, form.title, form.createdAt);
      }
      onNotify(`تم تصدير الاستمارة (${kind.toUpperCase()}) بنجاح ✓`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تصدير الاستمارة');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[93vh] overflow-y-auto bg-[#F8FAFC] border border-[#CBD5E1] rounded-2xl shadow-2xl"
      >
        <input
          ref={fileRef}
          type="file"
          accept=".docx,.doc,.pdf,.xlsx,.xls,.csv,.txt,image/*"
          onChange={handleImportFormFile}
          className="hidden"
        />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[#0F172A] text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-5 h-5 text-[#60A5FA]" />
            <div>
              <h2 className="font-editorial text-base sm:text-lg font-bold">
                استوديو الاستمارات الذكي (إنشاء · استيراد ملفات · تعديل · حفظ كقالب)
              </h2>
              <p className="text-[11px] text-[#CBD5E1]">
                حول أي ملف Word / PDF / Excel / صورة إلى استمارة مهيكلة قابلة للتعديل والتوليد الذكي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-white cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Action Bar */}
        <div className="px-5 py-3 bg-white border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setForm(createBlankEditableForm());
                setSmartReviewBanner('');
              }}
              className={`min-h-[36px] px-3 bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#93C5FD] text-[#1E3A8A] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>استمارة جديدة</span>
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={importing}
              className={`min-h-[36px] px-3 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
            >
              {importing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileUp className="w-3.5 h-3.5" />
              )}
              <span>استيراد استمارة (Word / PDF / Excel / صورة)</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAsFixedTemplate}
              className={`min-h-[36px] px-3 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>حفظ الاستمارة كقالب ثابت</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onInsertFormIntoReport({
                id: form.id,
                category: 'behavior',
                title: form.title,
                fields: form.fields.map((f) => ({
                  label: f.label,
                  value: f.value || '[ ... ]',
                })),
              });
              onNotify(`تم إدراج "${form.title}" في التقرير الحالي ✓`);
            }}
            className={`min-h-[36px] px-3.5 bg-[#1E3A8A] hover:bg-[#172E6E] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>إدراج في التقرير الحالي</span>
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {importProgress && (
            <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] font-bold text-[#1E3A8A]">
              {importProgress.label} ({importProgress.percent}%)
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-bold">
              {errorMsg}
            </div>
          )}

          {smartReviewBanner && (
            <div className="p-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-bold">
              {smartReviewBanner}
            </div>
          )}

          {/* Saved Fixed Form Templates */}
          {savedTemplates.length > 0 && (
            <div className="bg-white p-3 rounded-xl border border-[#E2E8F0] space-y-2">
              <div className="font-bold text-[#0F172A]">
                القوالب الثابتة المحفوظة ({savedTemplates.length}):
              </div>
              <div className="flex flex-wrap gap-2">
                {savedTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1F5F9] border border-[#CBD5E1]"
                  >
                    <button
                      type="button"
                      onClick={() => setForm({ ...tpl, id: `form-${Date.now()}` })}
                      className="font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      {tpl.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedTemplates(deleteCustomFormTemplate(tpl.id))}
                      className="text-[#DC2626] hover:bg-[#FEE2E2] p-0.5 rounded cursor-pointer"
                      title="حذف القالب"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Form Editor + Smart Generator + Design Options */}
            <div className="lg:col-span-6 space-y-3">
              {/* Design Choice: Original vs Changed vs New Generated */}
              <div className="bg-white p-3.5 rounded-xl border border-[#CBD5E1] space-y-2">
                <div className="font-bold text-[#0F172A]">خيار تصميم الاستمارة:</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['original', 'الاحتفاظ بالتصميم الأصلي'],
                      ['changed', 'تغيير التصميم'],
                      ['new-generated', 'توليد تصميم جديد'],
                    ] as Array<[FormDesignChoice, string]>
                  ).map(([dc, lbl]) => (
                    <button
                      key={dc}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, designChoice: dc }))}
                      className={`min-h-[34px] px-2 border font-bold text-[11px] cursor-pointer ${buttonRadiusClass}`}
                      style={{
                        backgroundColor: form.designChoice === dc ? '#1E3A8A' : '#F8FAFC',
                        color: form.designChoice === dc ? '#FFFFFF' : '#334155',
                        borderColor: form.designChoice === dc ? '#1E3A8A' : '#CBD5E1',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {form.designChoice !== 'original' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(
                      [
                        ['classic-blue', 'أزرق رسمي'],
                        ['calm-green', 'أخضر تأهيلي'],
                        ['warm-bronze', 'دافئ كلاسيكي'],
                      ] as const
                    ).map(([pal, lbl]) => (
                      <button
                        key={pal}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, designPalette: pal }))}
                        className="px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer"
                        style={{
                          backgroundColor:
                            form.designPalette === pal ? PALETTE_STYLES[pal].headerBg : '#FFFFFF',
                          borderColor: PALETTE_STYLES[pal].border,
                          color: PALETTE_STYLES[pal].accent,
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Editable Title & Fields */}
              <div className="bg-white p-3.5 rounded-xl border border-[#CBD5E1] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold mb-1">عنوان الاستمارة</label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      className="w-full min-h-[34px] px-2.5 border border-[#CBD5E1] rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">التاريخ</label>
                    <input
                      type="text"
                      value={form.createdAt}
                      onChange={(e) => setForm((p) => ({ ...p, createdAt: e.target.value }))}
                      className="w-full min-h-[34px] px-2.5 border border-[#CBD5E1] rounded"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold text-[#0F172A]">حقول الاستمارة القابلة للتعديل:</span>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['text', '+ نص'],
                        ['select', '+ قائمة'],
                        ['date', '+ تاريخ'],
                        ['signature', '+ توقيع'],
                        ['image', '+ صورة'],
                      ] as Array<[FormFieldInputType, string]>
                    ).map(([t, lbl]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleAddField(t)}
                        className="px-2 py-0.5 rounded bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] font-bold text-[10.5px] cursor-pointer"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {form.fields.map((fld) => (
                    <div
                      key={fld.id}
                      className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={fld.label}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              fields: p.fields.map((x) =>
                                x.id === fld.id ? { ...x, label: e.target.value } : x
                              ),
                            }))
                          }
                          className="flex-1 px-2 py-1 bg-white border border-[#CBD5E1] rounded font-bold text-[11px]"
                        />
                        <select
                          value={fld.type}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              fields: p.fields.map((x) =>
                                x.id === fld.id
                                  ? { ...x, type: e.target.value as FormFieldInputType }
                                  : x
                              ),
                            }))
                          }
                          className="px-1.5 py-1 bg-white border border-[#CBD5E1] rounded text-[11px]"
                        >
                          <option value="text">نص</option>
                          <option value="select">قائمة</option>
                          <option value="date">تاريخ</option>
                          <option value="signature">توقيع</option>
                          <option value="image">صورة</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              fields: p.fields.filter((x) => x.id !== fld.id),
                            }))
                          }
                          className="p-1 text-[#DC2626] hover:bg-[#FEE2E2] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {fld.type === 'select' ? (
                        <select
                          value={fld.value}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              fields: p.fields.map((x) =>
                                x.id === fld.id ? { ...x, value: e.target.value } : x
                              ),
                            }))
                          }
                          className="w-full px-2 py-1 bg-white border border-[#CBD5E1] rounded"
                        >
                          {(fld.options || ['ممتاز', 'جيد', 'يحتاج دعم']).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : fld.type === 'image' || fld.type === 'signature' ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={fld.value}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                fields: p.fields.map((x) =>
                                  x.id === fld.id ? { ...x, value: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder={
                              fld.type === 'signature' ? 'اسم الموقّع أو التوقيع...' : 'وصف الصورة...'
                            }
                            className="flex-1 px-2 py-1 bg-white border border-[#CBD5E1] rounded"
                          />
                          <label className="px-2 py-1 bg-white border border-[#93C5FD] text-[#1E3A8A] rounded font-bold cursor-pointer">
                            رفع
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleFieldImageUpload(fld.id, e.target.files?.[0])}
                              className="hidden"
                            />
                          </label>
                        </div>
                      ) : (
                        <input
                          type={fld.type === 'date' ? 'text' : 'text'}
                          value={fld.value}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              fields: p.fields.map((x) =>
                                x.id === fld.id ? { ...x, value: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder={fld.type === 'date' ? 'YYYY/MM/DD' : 'أدخل القيمة...'}
                          className="w-full px-2 py-1 bg-white border border-[#CBD5E1] rounded"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Grounded Smart Generator for Form */}
              <div className="bg-[#F5F3FF] p-3.5 rounded-xl border border-[#DDD6FE] space-y-2">
                <div className="font-bold text-[#5B21B6] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>توليد محتوى جديد للاستمارة ذكي ومتقدم (بياناتك فقط + مراجعة لغوية)</span>
                </div>
                <textarea
                  rows={3}
                  value={rawNotesInput}
                  onChange={(e) => setRawNotesInput(e.target.value)}
                  placeholder="أدخل بيانات أو ملاحظات الحالة هنا، وسيتم تعبئة حقول الاستمارة من كلامك فقط ومراجعتها إملائياً قبل المعاينة..."
                  className="w-full p-2.5 bg-white border border-[#C4B5FD] rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleSmartGenerateFormContent}
                  className={`w-full min-h-[36px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                >
                  <Sparkles className="w-4 h-4 text-[#FDE047]" />
                  <span>توليد محتوى الاستمارة والمراجعة اللغوية قبل العرض</span>
                </button>
              </div>
            </div>

            {/* Right: Live Preview & Export Bar */}
            <div className="lg:col-span-6 space-y-3">
              <div className="bg-white p-3 rounded-xl border border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#0F172A]">
                  معاينة الاستمارة قبل الحفظ والتصدير
                </span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportPreviewVisual('pdf')}
                    className="px-2 py-1 rounded bg-[#DC2626] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileDown className="w-3 h-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportFormWord}
                    className="px-2 py-1 rounded bg-[#1E3A8A] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" />
                    <span>Word</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportFormExcel}
                    className="px-2 py-1 rounded bg-[#14532D] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3 h-3" />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportPreviewVisual('png')}
                    className="px-2 py-1 rounded bg-[#0EA5E9] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ImageIcon className="w-3 h-3" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportPreviewVisual('jpg')}
                    className="px-2 py-1 rounded bg-[#D97706] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>JPG</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportPreviewVisual('html')}
                    className="px-2 py-1 rounded bg-[#059669] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileCode2 className="w-3 h-3" />
                    <span>HTML</span>
                  </button>
                </div>
              </div>

              {showPreSavePreview && (
                <div
                  ref={previewCardRef}
                  className="bg-white p-6 rounded-xl border-2 shadow-sm space-y-4"
                  style={{
                    borderColor: palette.border,
                  }}
                >
                  {form.designChoice === 'original' && form.originalPreviewDataUrl && (
                    <div className="border border-[#E2E8F0] rounded-lg overflow-hidden mb-3">
                      <div className="px-2.5 py-1 bg-[#F8FAFC] text-[10.5px] font-bold text-[#64748B]">
                        الخلفية الأصلية المستوردة:
                      </div>
                      <img
                        src={form.originalPreviewDataUrl}
                        alt="تصميم الاستمارة الأصلي"
                        className="w-full max-h-52 object-contain bg-white"
                      />
                    </div>
                  )}

                  <div
                    className="p-3.5 rounded-lg border-b-2 flex items-center justify-between"
                    style={{
                      backgroundColor: palette.headerBg,
                      borderColor: palette.border,
                    }}
                  >
                    <div>
                      <h3
                        className="font-editorial text-lg font-bold"
                        style={{ color: palette.accent }}
                      >
                        {form.title}
                      </h3>
                      <p className="text-[11px] text-[#475569]">{form.subtitle}</p>
                    </div>
                    <div className="text-[11px] font-bold tabular-nums-ar text-[#334155]">
                      التاريخ: {form.createdAt}
                    </div>
                  </div>

                  <div
                    className={`grid gap-2.5 ${
                      form.designChoice === 'new-generated' ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {form.fields.map((fld) => (
                      <div
                        key={fld.id}
                        className="p-2.5 rounded-lg border border-[#CBD5E1]"
                        style={{ backgroundColor: palette.softBg }}
                      >
                        <div className="text-[10.5px] font-bold text-[#64748B] mb-1">
                          {fld.label}
                        </div>
                        {fld.imageDataUrl ? (
                          <img
                            src={fld.imageDataUrl}
                            alt={fld.label}
                            className="h-14 w-auto object-contain"
                          />
                        ) : (
                          <div className="font-bold text-[#0F172A] text-xs min-h-[18px]">
                            {fld.value || '[ ... ]'}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {form.notes && (
                    <div className="p-3 rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] text-[11.5px] leading-relaxed">
                      <div className="font-bold text-[#334155] mb-1">الملاحظات المعتمدة:</div>
                      <div>{form.notes}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
