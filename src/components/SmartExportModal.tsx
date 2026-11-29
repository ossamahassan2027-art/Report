import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  FileCode2,
  FileDown,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Languages,
  Layers,
  Loader2,
  Printer,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { LayoutMode, ReportLanguage, ViewFormat } from '../types/report';
import {
  ExportFormatOption,
  ExportQualityOption,
  ExportScopeOption,
  PreExportSettings,
} from '../types/projectWorkflow';

interface SmartExportModalProps {
  open: boolean;
  onClose: () => void;
  language: ReportLanguage;
  layoutMode: LayoutMode;
  viewFormat: ViewFormat;
  busy: boolean;
  docTitle?: string;
  childName?: string;
  selectedCountSummary?: string;
  exportProgress?: { percent: number; label: string } | null;
  exportError?: string;
  onExportPng: (mode: 'separate' | 'stitched', settings?: PreExportSettings) => Promise<void>;
  onExportJpg?: (mode: 'separate' | 'stitched', settings?: PreExportSettings) => Promise<void>;
  onExportDirectPdf?: (settings?: PreExportSettings) => Promise<void>;
  onExportStandaloneHtml?: (settings?: PreExportSettings) => Promise<void>;
  onExportInfographicPng: () => Promise<void>;
  onExportWord: (settings?: PreExportSettings) => Promise<void>;
  onExportExcel: (settings?: PreExportSettings) => void;
  onPrintPdf: () => void;
  onExportBilingualWord: () => Promise<void>;
  onOpenAutoFormat?: () => void;
}

export const SmartExportModal: React.FC<SmartExportModalProps> = ({
  open,
  onClose,
  language,
  layoutMode,
  busy,
  docTitle,
  childName,
  selectedCountSummary,
  exportProgress,
  exportError,
  onExportPng,
  onExportJpg,
  onExportDirectPdf,
  onExportStandaloneHtml,
  onExportInfographicPng,
  onExportWord,
  onExportExcel,
  onPrintPdf,
  onExportBilingualWord,
  onOpenAutoFormat,
}) => {
  const [bundleWord, setBundleWord] = useState(true);
  const [bundleExcel, setBundleExcel] = useState(true);
  const [bundlePng, setBundlePng] = useState(true);
  const [bundleInfographic, setBundleInfographic] = useState(true);
  const [bundleDone, setBundleDone] = useState(false);

  // Additive Pre-Export Smart Options & Live Preview
  const [preSettings, setPreSettings] = useState<PreExportSettings>({
    format: 'pdf',
    scope: 'all',
    quality: 'high',
    pageNumber: 1,
  });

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

  const handleBatchExport = async () => {
    setBundleDone(false);
    if (bundleWord) await onExportWord(preSettings);
    if (bundleExcel) onExportExcel(preSettings);
    if (bundlePng) {
      await onExportPng(layoutMode === 'two-page' ? 'stitched' : 'separate', preSettings);
    }
    if (bundleInfographic) await onExportInfographicPng();
    setBundleDone(true);
    setTimeout(() => setBundleDone(false), 3000);
  };

  const handleExecuteChosenExport = async () => {
    const mode = layoutMode === 'two-page' ? 'stitched' : 'separate';
    if (preSettings.format === 'pdf' && onExportDirectPdf) {
      await onExportDirectPdf(preSettings);
    } else if (preSettings.format === 'word') {
      await onExportWord(preSettings);
    } else if (preSettings.format === 'excel') {
      onExportExcel(preSettings);
    } else if (preSettings.format === 'png') {
      await onExportPng(mode, preSettings);
    } else if (preSettings.format === 'jpg' && onExportJpg) {
      await onExportJpg(mode, preSettings);
    } else if (preSettings.format === 'html' && onExportStandaloneHtml) {
      await onExportStandaloneHtml(preSettings);
    } else if (preSettings.format === 'print') {
      onClose();
      setTimeout(onPrintPdf, 150);
    }
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-export-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[#FBF9F5] border border-[#D6CEBE] rounded-t-3xl sm:rounded-xl shadow-xl"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden w-10 h-1.5 bg-[#D6CEBE] rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5DEC9] bg-white">
          <div>
            <h2 id="smart-export-title" className="font-editorial text-xl font-bold text-[#1C1917]">
              مركز التصدير الذكي المتقدم
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              اللغة الحالية للتصدير: {language === 'ar' ? 'العربية الرسمية' : 'English Translation'} · خيارات ذكية + معاينة قبل التنفيذ
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenAutoFormat && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setTimeout(onOpenAutoFormat, 80);
                }}
                className="min-h-[38px] px-3 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>✨ تنسيق آلي ذكي</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFEAE0] rounded-lg cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Single Format Grid */}
        <div className="p-5 space-y-4">
          {/* Additive Pre-Export Smart Options & Live Preview */}
          <div className="bg-white border border-[#93C5FD] rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
                <Sliders className="w-4 h-4" />
                <span>خيارات ما قبل التصدير (اختر الصيغة · النطاق · الجودة)</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669]">
                <Eye className="w-3.5 h-3.5" />
                <span>معاينة جاهزة قبل التصدير</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="font-bold text-[#334155] mb-1.5">1. اختر الصيغة:</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['pdf', 'PDF'],
                      ['word', 'Word'],
                      ['excel', 'Excel'],
                      ['png', 'PNG'],
                      ['jpg', 'JPG'],
                      ['html', 'HTML ملف واحد'],
                      ['print', 'طباعة'],
                    ] as Array<[ExportFormatOption, string]>
                  ).map(([fmt, lbl]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setPreSettings((p) => ({ ...p, format: fmt }))}
                      className="px-2.5 py-1 rounded-lg border font-bold text-[11px] cursor-pointer"
                      style={{
                        backgroundColor: preSettings.format === fmt ? '#1E3A8A' : '#F8FAFC',
                        color: preSettings.format === fmt ? '#FFFFFF' : '#334155',
                        borderColor: preSettings.format === fmt ? '#1E3A8A' : '#CBD5E1',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-bold text-[#334155] mb-1.5">2. ما سيتم تصديره:</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'الكل'],
                      ['current-page', 'الصفحة الحالية'],
                      ['selected-only', 'المحدد فقط'],
                    ] as Array<[ExportScopeOption, string]>
                  ).map(([sc, lbl]) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setPreSettings((p) => ({ ...p, scope: sc }))}
                      className="px-2.5 py-1 rounded-lg border font-bold text-[11px] cursor-pointer"
                      style={{
                        backgroundColor: preSettings.scope === sc ? '#059669' : '#F8FAFC',
                        color: preSettings.scope === sc ? '#FFFFFF' : '#334155',
                        borderColor: preSettings.scope === sc ? '#059669' : '#CBD5E1',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {preSettings.scope === 'current-page' && layoutMode === 'two-page' && (
                  <div className="flex items-center gap-1.5 mt-1.5 text-[11px]">
                    <span>اختر الصفحة:</span>
                    {([1, 2] as const).map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setPreSettings((p) => ({ ...p, pageNumber: pg }))}
                        className="px-2 py-0.5 rounded border font-bold cursor-pointer"
                        style={{
                          backgroundColor: preSettings.pageNumber === pg ? '#EFF6FF' : '#FFFFFF',
                          borderColor: preSettings.pageNumber === pg ? '#2563EB' : '#CBD5E1',
                        }}
                      >
                        صفحة {pg}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="font-bold text-[#334155] mb-1.5">3. اختر الجودة:</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['normal', 'عادية (سريعة)'],
                      ['high', 'عالية (فائقة)'],
                    ] as Array<[ExportQualityOption, string]>
                  ).map(([ql, lbl]) => (
                    <button
                      key={ql}
                      type="button"
                      onClick={() => setPreSettings((p) => ({ ...p, quality: ql }))}
                      className="px-2.5 py-1 rounded-lg border font-bold text-[11px] cursor-pointer"
                      style={{
                        backgroundColor: preSettings.quality === ql ? '#7C3AED' : '#F8FAFC',
                        color: preSettings.quality === ql ? '#FFFFFF' : '#334155',
                        borderColor: preSettings.quality === ql ? '#7C3AED' : '#CBD5E1',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Pre-Export Summary Preview & Execute Button */}
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-[11.5px]">
              <div className="space-y-0.5">
                <div className="font-bold text-[#0F172A]">
                  معاينة التصدير: {docTitle || 'التقرير التربوي الرسمي'} ({childName || 'الحالة'})
                </div>
                <div className="text-[#475569]">
                  الصيغة: <strong>{preSettings.format.toUpperCase()}</strong> · النطاق:{' '}
                  <strong>
                    {preSettings.scope === 'all'
                      ? 'المستند بالكامل'
                      : preSettings.scope === 'current-page'
                      ? `الصفحة رقم ${preSettings.pageNumber}`
                      : 'البنود المحددة فقط'}
                  </strong>{' '}
                  · الجودة: <strong>{preSettings.quality === 'high' ? 'عالية' : 'عادية'}</strong>
                  {selectedCountSummary ? ` · ${selectedCountSummary}` : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={handleExecuteChosenExport}
                className="min-h-[38px] px-4 bg-[#1E3A8A] hover:bg-[#172E6E] text-white font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>تصدير الآن بالخيارات المحددة</span>
              </button>
            </div>
          </div>

          {exportProgress && (
            <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#1E3A8A]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{exportProgress.label}</span>
                </span>
                <span className="tabular-nums-ar">{exportProgress.percent}%</span>
              </div>
              <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-[#BFDBFE]">
                <div
                  className="h-full bg-[#2563EB] transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(4, exportProgress.percent))}%` }}
                />
              </div>
            </div>
          )}

          {exportError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {onExportDirectPdf && (
              <button
                type="button"
                onClick={() => onExportDirectPdf(preSettings)}
                className="min-h-[60px] flex items-start gap-3 p-3.5 bg-white hover:bg-[#FEF2F2] border border-[#DDD5C7] hover:border-[#DC2626] rounded-lg text-right transition-colors cursor-pointer"
              >
                <FileDown className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#1C1917]">ملف PDF مباشر مضغوط (A4)</div>
                  <div className="text-[11px] text-[#57534E] mt-0.5">
                    تنزيل سريع بدون تجميد وبحجم ملف خفيف وجودة واضحة
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onExportPng(layoutMode === 'two-page' ? 'stitched' : 'separate', preSettings)
              }
              className="min-h-[60px] flex items-start gap-3 p-3.5 bg-white hover:bg-[#F1F5FB] border border-[#DDD5C7] hover:border-[#1E3A8A] rounded-lg text-right transition-colors cursor-pointer"
            >
              <ImageIcon className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-[#1C1917]">صورة التقرير A4 (PNG)</div>
                <div className="text-[11px] text-[#57534E] mt-0.5">
                  دقة عالية بالشعارات والألوان مناسبة للواتساب والطباعة
                </div>
              </div>
            </button>

            {onExportJpg && (
              <button
                type="button"
                onClick={() =>
                  onExportJpg(layoutMode === 'two-page' ? 'stitched' : 'separate', preSettings)
                }
                className="min-h-[60px] flex items-start gap-3 p-3.5 bg-white hover:bg-[#FFFBEB] border border-[#DDD5C7] hover:border-[#D97706] rounded-lg text-right transition-colors cursor-pointer"
              >
                <ImageIcon className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#1C1917]">صورة التقرير A4 (JPG)</div>
                  <div className="text-[11px] text-[#57534E] mt-0.5">
                    ملف صورة مضغوط وخفيف للمشاركة السريعة بنفس الجودة
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={onExportInfographicPng}
              className="min-h-[60px] flex items-start gap-3 p-3.5 bg-white hover:bg-[#F1F5FB] border border-[#DDD5C7] hover:border-[#1E3A8A] rounded-lg text-right transition-colors cursor-pointer"
            >
              <Layers className="w-5 h-5 text-[#8C6D3F] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-[#1C1917]">صورة الإنفوجراف التلخيصي (PNG)</div>
                <div className="text-[11px] text-[#57534E] mt-0.5">
                  ملصق بصري مقارن للبيئة والتوصيات قابل للمشاركة السريعة
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onExportWord(preSettings)}
              className="min-h-[60px] flex items-start gap-3 p-3.5 bg-white hover:bg-[#F1F5FB] border border-[#DDD5C7] hover:border-[#1E3A8A] rounded-lg text-right transition-colors cursor-pointer"
            >
              <FileText className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-[#1C1917]">مستند Word قابل للتعديل (.docx)</div>
                <div className="text-[11px] text-[#57534E] mt-0.5">
                  ملف وورد أصلي منسق بالكامل باللغة الحالية
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onExportExcel(preSettings)}
              className="min-h-[60px] flex items-start gap-3 p-3.5 bg-white hover:bg-[#F1F5FB] border border-[#DDD5C7] hover:border-[#1E3A8A] rounded-lg text-right transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-[#1C1917]">مصنف Excel منظم (.xlsx)</div>
                <div className="text-[11px] text-[#57534E] mt-0.5">
                  ورقتا عمل: بيانات الحالة + مصفوفة التحليل والتوصيات
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onExportBilingualWord}
              className="min-h-[56px] flex items-center justify-between p-3.5 bg-white hover:bg-[#F1F5FB] border border-[#DDD5C7] hover:border-[#1E3A8A] rounded-lg text-right transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Languages className="w-5 h-5 text-[#1E3A8A] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#1C1917]">نسختا Word (عربي + إنجليزي)</div>
                  <div className="text-[11px] text-[#57534E]">تحميل النسختين العربية والإنجليزية معاً</div>
                </div>
              </div>
            </button>

            {onExportStandaloneHtml && (
              <button
                type="button"
                onClick={() => onExportStandaloneHtml(preSettings)}
                className="min-h-[56px] flex items-center justify-between p-3.5 bg-white hover:bg-[#ECFDF5] border border-[#DDD5C7] hover:border-[#059669] rounded-lg text-right transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <FileCode2 className="w-5 h-5 text-[#059669] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-[#1C1917]">ملف HTML واحد يعمل بدون إنترنت</div>
                    <div className="text-[11px] text-[#57534E]">نسخة مستقلة جاهزة للفتح والطباعة على أي جهاز</div>
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(onPrintPdf, 150);
              }}
              className="min-h-[56px] flex items-center justify-between p-3.5 bg-white hover:bg-[#EFEAE0] border border-[#DDD5C7] rounded-lg text-right transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Printer className="w-5 h-5 text-[#292524] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#1C1917]">طباعة / حفظ كـ PDF A4</div>
                  <div className="text-[11px] text-[#57534E]">تنسيق طباعة متطابق بدون هوامش</div>
                </div>
              </div>
            </button>
          </div>

          {/* Smart Bundle Export */}
          <div className="border border-[#D6CEBE] bg-[#F4EFE6] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[#1C1917]">
                تصدير الحزمة الذكية المتعددة (دفعة واحدة)
              </div>
              {bundleDone && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
                  <Check className="w-3.5 h-3.5" />
                  تم تصدير الحزمة
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="min-h-[44px] flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#DDD5C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={bundleWord}
                  onChange={(e) => setBundleWord(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                <span>Word (.docx)</span>
              </label>
              <label className="min-h-[44px] flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#DDD5C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={bundleExcel}
                  onChange={(e) => setBundleExcel(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                <span>Excel (.xlsx)</span>
              </label>
              <label className="min-h-[44px] flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#DDD5C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={bundlePng}
                  onChange={(e) => setBundlePng(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                <span>تقرير PNG</span>
              </label>
              <label className="min-h-[44px] flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#DDD5C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={bundleInfographic}
                  onChange={(e) => setBundleInfographic(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                <span>إنفوجراف PNG</span>
              </label>
            </div>

            <button
              type="button"
              disabled={!bundleWord && !bundleExcel && !bundlePng && !bundleInfographic}
              onClick={handleBatchExport}
              className="w-full min-h-[48px] py-2.5 px-4 bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-50 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            >
              {busy ? 'جاري التصدير...' : 'تصدير الملفات المحددة دفعة واحدة'}
            </button>
            {!bundleWord && !bundleExcel && !bundlePng && !bundleInfographic && (
              <p className="text-[11px] text-[#B91C1C] font-medium text-center">
                اختر صيغة واحدة على الأقل لتفعيل التصدير المتعدد.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
