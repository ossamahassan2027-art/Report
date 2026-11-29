import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  analyzeAndEnhanceImageLocally,
  SmartImageAnalysisReport,
} from '../utils/smartImageEnhancer';

export interface SmartImageEnhancerTarget {
  label: string;
  currentDataUrl: string;
  originalDataUrl?: string;
}

interface SmartImageEnhancerModalProps {
  open: boolean;
  target: SmartImageEnhancerTarget | null;
  onClose: () => void;
  onSaveEnhanced: (enhancedDataUrl: string, preservedOriginalUrl: string) => void;
  onRestoreOriginal?: (originalUrl: string) => void;
}

export const SmartImageEnhancerModal: React.FC<SmartImageEnhancerModalProps> = ({
  open,
  target,
  onClose,
  onSaveEnhanced,
  onRestoreOriginal,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [report, setReport] = useState<SmartImageAnalysisReport | null>(null);

  useEffect(() => {
    if (!open || !target?.currentDataUrl) {
      setReport(null);
      setErrorMsg('');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setReport(null);

    analyzeAndEnhanceImageLocally(target.currentDataUrl)
      .then((res) => {
        if (!cancelled) {
          setReport(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'تعذر تحليل الصورة محلياً داخل المتصفح'
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, target?.currentDataUrl]);

  if (!open || !target) return null;

  const hasSavedOriginal = Boolean(
    target.originalDataUrl && target.originalDataUrl !== target.currentDataUrl
  );

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="no-print fixed inset-0 z-[110] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h3 className="m-0 text-sm font-bold">
                التحسين والتصحيح الذكي — {target.label}
              </h3>
              <p className="m-0 text-[11px] text-[#CBD5E1]">
                معالجة فورية 100% داخل المتصفح — يحسن الجودة البصرية فقط دون تغيير أي نص أو شعار أو بيانات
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

        {/* Body */}
        <div className="p-4 md:p-5 overflow-y-auto space-y-4 text-xs flex-1 bg-[#F8FAFC]">
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#1E3A8A] font-bold">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span>جاري فحص التشويش والإضاءة والميلان والتباين محلياً داخل المتصفح...</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-bold">
              {errorMsg}
            </div>
          )}

          {report && (
            <>
              {/* Diagnostics Banner */}
              {!report.needsEnhancement ? (
                <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#34D399] text-[#065F46] flex items-center gap-2.5 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-[#059669]" />
                  <span>{report.statusMessage}</span>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] space-y-2">
                  <div className="font-bold text-[#92400E] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{report.statusMessage}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {report.issues.map((iss) => (
                      <span
                        key={iss.id}
                        title={iss.detail}
                        className="px-2.5 py-1 rounded-md bg-white border border-[#F59E0B] text-[#78350F] font-bold text-[11px]"
                      >
                        • {iss.label}
                      </span>
                    ))}
                  </div>
                  {report.appliedFixes.length > 0 && (
                    <div className="text-[11px] font-semibold text-[#065F46] pt-1">
                      الإصلاحات المطبقة: {report.appliedFixes.join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {/* Before / After Side-by-Side Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-[#CBD5E1] rounded-xl p-3 space-y-2">
                  <div className="font-bold text-[#334155] flex items-center justify-between">
                    <span>قبل التحسين (الأصل)</span>
                    <span className="text-[10.5px] text-[#64748B]">
                      السطوع: {report.metrics.avgLuma} · الحدة: {report.metrics.sharpness}
                    </span>
                  </div>
                  <div className="h-[270px] rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center p-2 overflow-hidden">
                    <img
                      src={report.originalDataUrl}
                      alt="قبل التحسين"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                </div>

                <div className="bg-white border-2 border-[#059669] rounded-xl p-3 space-y-2">
                  <div className="font-bold text-[#065F46] flex items-center justify-between">
                    <span>بعد التحسين الذكي</span>
                    <span className="text-[10.5px] text-[#059669]">
                      {report.needsEnhancement ? 'جودة محسّنة جاهزة ✓' : 'الصورة سليمة ✓'}
                    </span>
                  </div>
                  <div className="h-[270px] rounded-lg bg-[#F8FAFC] border border-[#A7F3D0] flex items-center justify-center p-2 overflow-hidden">
                    <img
                      src={report.enhancedDataUrl}
                      alt="بعد التحسين"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {hasSavedOriginal && onRestoreOriginal && target.originalDataUrl && (
              <button
                type="button"
                onClick={() => {
                  onRestoreOriginal(target.originalDataUrl!);
                  onClose();
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تراجع / استعادة الأصل المحفوظ</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 rounded-lg bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-bold cursor-pointer"
            >
              الاحتفاظ بالأصل
            </button>

            {report && report.needsEnhancement && (
              <button
                type="button"
                onClick={() => {
                  const orig = target.originalDataUrl || report.originalDataUrl;
                  onSaveEnhanced(report.enhancedDataUrl, orig);
                  onClose();
                }}
                className="min-h-[38px] px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ النسخة المحسنة</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
