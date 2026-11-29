import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Palette,
  SpellCheck,
  X,
} from 'lucide-react';
import {
  LinguisticIssueItem,
  SmartDesignPreset,
} from '../types/projectWorkflow';
import { SMART_DESIGN_PRESETS } from '../utils/projectContentEngine';

interface ContentReviewAndDesignsModalProps {
  open: boolean;
  initialTab?: 'review' | 'designs';
  issues: LinguisticIssueItem[];
  activeLightThemeId: string;
  buttonRadiusClass: string;
  onClose: () => void;
  onApplySingleFix: (issue: LinguisticIssueItem) => void;
  onIgnoreIssue: (issueId: string) => void;
  onApplyAllFixes: () => void;
  onApplySmartDesign: (preset: SmartDesignPreset) => void;
}

export const ContentReviewAndDesignsModal: React.FC<ContentReviewAndDesignsModalProps> = ({
  open,
  initialTab = 'review',
  issues,
  activeLightThemeId,
  buttonRadiusClass,
  onClose,
  onApplySingleFix,
  onIgnoreIssue,
  onApplyAllFixes,
  onApplySmartDesign,
}) => {
  const [tab, setTab] = useState<'review' | 'designs'>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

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

  const pendingCount = issues.filter((i) => i.status === 'pending').length;

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FBF9F5] border border-[#CBD5E1] rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-[#E2E8F0] rounded-t-2xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('review')}
              className={`min-h-[36px] px-3.5 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              style={{
                backgroundColor: tab === 'review' ? '#1E3A8A' : '#F1F5F9',
                color: tab === 'review' ? '#FFFFFF' : '#334155',
              }}
            >
              <SpellCheck className="w-4 h-4" />
              <span>مراجعة المحتوى ({pendingCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('designs')}
              className={`min-h-[36px] px-3.5 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              style={{
                backgroundColor: tab === 'designs' ? '#7C3AED' : '#F1F5F9',
                color: tab === 'designs' ? '#FFFFFF' : '#334155',
              }}
            >
              <Palette className="w-4 h-4" />
              <span>3 تصميمات ذكية</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          {tab === 'review' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-[#E2E8F0]">
                <div>
                  <div className="font-bold text-[#0F172A]">
                    الفحص اللغوي والإملائي والبيانات الناقصة
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    يفحص: الأخطاء الإملائية · علامات الترقيم · الأسماء الناقصة · التواريخ الناقصة
                  </div>
                </div>
                {pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={onApplyAllFixes}
                    className={`min-h-[36px] px-3.5 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>تطبيق كل التصحيحات</span>
                  </button>
                )}
              </div>

              {issues.length === 0 ? (
                <div className="p-6 text-center bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl text-[#065F46] font-bold">
                  المستند سليم! لم يتم العثور على أخطاء إملائية أو لغوية أو بيانات ناقصة.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="p-3 bg-white border rounded-xl space-y-2"
                      style={{
                        borderColor:
                          issue.status === 'fixed'
                            ? '#A7F3D0'
                            : issue.status === 'ignored'
                            ? '#E2E8F0'
                            : '#FDE68A',
                        opacity: issue.status === 'ignored' ? 0.6 : 1,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-bold text-[10.5px]">
                            {issue.categoryLabel}
                          </span>
                          <span className="font-bold text-[#0F172A]">{issue.fieldLabel}</span>
                        </div>

                        {issue.status === 'pending' ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onApplySingleFix(issue)}
                              className={`min-h-[30px] px-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>تصحيح تلقائي</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onIgnoreIssue(issue.id)}
                              className={`min-h-[30px] px-2.5 bg-[#F8FAFC] hover:bg-[#E2E8F0] border border-[#CBD5E1] text-[#475569] font-bold cursor-pointer ${buttonRadiusClass}`}
                            >
                              تجاهل
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-bold text-[#059669]">
                            {issue.status === 'fixed' ? 'تم التصحيح ✓' : 'تم التجاهل'}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[#64748B] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        <span>{issue.reason}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2 rounded bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                          <div className="font-bold mb-0.5">النص الحالي:</div>
                          <div className="line-clamp-2">{issue.originalSnippet}</div>
                        </div>
                        <div className="p-2 rounded bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                          <div className="font-bold mb-0.5">المقترح المنسق:</div>
                          <div className="line-clamp-2">{issue.suggestedSnippet}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="bg-white p-3 rounded-xl border border-[#E2E8F0]">
                <div className="font-bold text-[#0F172A]">
                  3 تصميمات ذكية مقترحة لهذا المشروع
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  تطبيق التصميم يغير الألوان والإطارات والمظهر فوراً دون تعديل أي كلمة من المحتوى.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {SMART_DESIGN_PRESETS.map((preset) => {
                  const isActive = activeLightThemeId === preset.lightThemeId;
                  return (
                    <div
                      key={preset.id}
                      className="p-4 bg-white border rounded-xl flex flex-wrap items-center justify-between gap-3"
                      style={{
                        borderColor: isActive ? preset.previewPrimary : '#CBD5E1',
                        boxShadow: isActive ? '0 0 0 2px rgba(37,99,235,0.12)' : undefined,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-14 rounded-lg border-2 flex flex-col justify-between p-1.5 shrink-0"
                          style={{
                            backgroundColor: preset.previewBg,
                            borderColor: preset.previewPrimary,
                          }}
                        >
                          <div
                            className="h-2 w-full rounded-xs"
                            style={{ backgroundColor: preset.previewPrimary }}
                          />
                          <div
                            className="h-1.5 w-3/4 rounded-xs"
                            style={{ backgroundColor: preset.previewSecondary }}
                          />
                          <div
                            className="h-3 w-full rounded-xs border"
                            style={{ borderColor: preset.previewBorder }}
                          />
                        </div>
                        <div>
                          <div className="font-bold text-sm text-[#0F172A]">{preset.name}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">{preset.subtitle}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onApplySmartDesign(preset)}
                        className={`min-h-[38px] px-4 font-bold text-white cursor-pointer ${buttonRadiusClass}`}
                        style={{ backgroundColor: preset.previewPrimary }}
                      >
                        {isActive ? 'مُطبق حالياً ✓' : 'تطبيق التصميم فوراً'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
