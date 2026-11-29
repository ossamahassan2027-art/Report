import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ImportedLogosConfig } from '../types/certificates';
import { fileToDataUrl, saveImportedLogos } from '../utils/logosAndAttachments';
import {
  SmartImageEnhancerModal,
  SmartImageEnhancerTarget,
} from './SmartImageEnhancerModal';

interface ImportLogosModalProps {
  open: boolean;
  currentLogos: ImportedLogosConfig;
  onClose: () => void;
  onLogosSaved: (next: ImportedLogosConfig) => void;
  onNotify: (msg: string) => void;
}

export const ImportLogosModal: React.FC<ImportLogosModalProps> = ({
  open,
  currentLogos,
  onClose,
  onLogosSaved,
  onNotify,
}) => {
  const [draft, setDraft] = useState<ImportedLogosConfig>(currentLogos);
  const [enhancerTarget, setEnhancerTarget] = useState<{
    side: 'right' | 'left';
    target: SmartImageEnhancerTarget;
  } | null>(null);

  const rightInputRef = useRef<HTMLInputElement | null>(null);
  const leftInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(currentLogos);
    }
  }, [open, currentLogos]);

  if (!open) return null;

  const handlePickFile = async (side: 'right' | 'left', file: File) => {
    const valid = /\.(png|jpe?g|svg)$/i.test(file.name) ||
      ['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type);
    if (!valid) {
      onNotify('يرجى اختيار ملف شعار بصيغة PNG أو JPG أو SVG فقط');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setDraft((prev) =>
        side === 'right'
          ? {
              ...prev,
              rightLogoDataUrl: dataUrl,
              rightLogoOriginalUrl: dataUrl,
            }
          : {
              ...prev,
              leftLogoDataUrl: dataUrl,
              leftLogoOriginalUrl: dataUrl,
            }
      );
      onNotify(
        side === 'right'
          ? 'تم تحميل معاينة الشعار الأيمن — اضغط حفظ الشعارين للاعتماد'
          : 'تم تحميل معاينة الشعار الأيسر — اضغط حفظ الشعارين للاعتماد'
      );
    } catch {
      onNotify('تعذر قراءة ملف الشعار');
    }
  };

  const handleSave = () => {
    const saved = saveImportedLogos(draft);
    onLogosSaved(saved);
    onNotify('تم حفظ الشعارات المستوردة في المتصفح وتطبيقها على الشهادات والتقارير ✓');
    onClose();
  };

  return (
    <>
      <SmartImageEnhancerModal
        open={Boolean(enhancerTarget)}
        target={enhancerTarget?.target || null}
        onClose={() => setEnhancerTarget(null)}
        onSaveEnhanced={(enhanced, orig) => {
          if (!enhancerTarget) return;
          if (enhancerTarget.side === 'right') {
            setDraft((p) => ({
              ...p,
              rightLogoDataUrl: enhanced,
              rightLogoOriginalUrl: orig,
            }));
          } else {
            setDraft((p) => ({
              ...p,
              leftLogoDataUrl: enhanced,
              leftLogoOriginalUrl: orig,
            }));
          }
          onNotify('تم تحسين جودة الشعار وحفظ النسخة المحسنة في المعاينة ✓');
        }}
        onRestoreOriginal={(orig) => {
          if (!enhancerTarget) return;
          if (enhancerTarget.side === 'right') {
            setDraft((p) => ({ ...p, rightLogoDataUrl: orig }));
          } else {
            setDraft((p) => ({ ...p, leftLogoDataUrl: orig }));
          }
          onNotify('تمت استعادة الشعار الأصلي بنجاح');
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
          className="w-full max-w-3xl bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 bg-[#1A237E] text-white">
            <div className="flex items-center gap-2">
              <ImagePlus className="w-5 h-5 text-[#FACC15]" />
              <div>
                <h3 className="m-0 text-sm font-bold">
                  استيراد الشعارات الرسمية (شعار يمين + شعار يسار)
                </h3>
                <p className="m-0 text-[11px] text-[#CBD5E1]">
                  يقبل PNG / JPG / SVG — يحفظ في المتصفح تلقائياً ويُستخدم في كل شهادة وتقرير، أو يترك المكان فارغاً عند عدم الاستيراد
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
            ref={rightInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePickFile('right', f);
              e.target.value = '';
            }}
          />
          <input
            ref={leftInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePickFile('left', f);
              e.target.value = '';
            }}
          />

          {/* Body: Two Logo Cards with Live Preview Before Save */}
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto text-xs bg-[#F8FAFC]">
            {(
              [
                {
                  side: 'right' as const,
                  title: 'الشعار الأيمن (شعار الجهة الرئيسية)',
                  url: draft.rightLogoDataUrl,
                  origUrl: draft.rightLogoOriginalUrl,
                  inputRef: rightInputRef,
                },
                {
                  side: 'left' as const,
                  title: 'الشعار الأيسر (شعار المركز / الشريك)',
                  url: draft.leftLogoDataUrl,
                  origUrl: draft.leftLogoOriginalUrl,
                  inputRef: leftInputRef,
                },
              ] as const
            ).map((slot) => (
              <div
                key={slot.side}
                className="bg-white border border-[#CBD5E1] rounded-xl p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="font-bold text-[#0F172A] text-sm">{slot.title}</div>

                {/* Live Preview Box */}
                <div className="h-44 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] flex flex-col items-center justify-center p-3 overflow-hidden">
                  {slot.url ? (
                    <img
                      src={slot.url}
                      alt={slot.title}
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-[#94A3B8] space-y-1">
                      <ImagePlus className="w-8 h-8 mx-auto opacity-60" />
                      <div className="font-bold">مكان الشعار فارغ حالياً</div>
                      <div className="text-[10.5px]">
                        لن يظهر أي شعار افتراضي عند عدم الرفع
                      </div>
                    </div>
                  )}
                </div>

                {/* Controls per Logo */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => slot.inputRef.current?.click()}
                    className="flex-1 min-h-[36px] px-3 bg-[#1A237E] hover:bg-[#1E3A8A] text-white rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{slot.url ? 'تغيير الشعار' : 'رفع شعار'}</span>
                  </button>

                  {slot.url && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setEnhancerTarget({
                            side: slot.side,
                            target: {
                              label: slot.title,
                              currentDataUrl: slot.url,
                              originalDataUrl: slot.origUrl,
                            },
                          })
                        }
                        className="min-h-[36px] px-2.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>تحسين ذكي</span>
                      </button>

                      {slot.origUrl && slot.origUrl !== slot.url && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) =>
                              slot.side === 'right'
                                ? { ...p, rightLogoDataUrl: slot.origUrl || '' }
                                : { ...p, leftLogoDataUrl: slot.origUrl || '' }
                            )
                          }
                          title="استعادة الشعار الأصلي"
                          className="min-h-[36px] px-2 bg-[#FEF3C7] text-[#92400E] rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setDraft((p) =>
                            slot.side === 'right'
                              ? { ...p, rightLogoDataUrl: '', rightLogoOriginalUrl: '' }
                              : { ...p, leftLogoDataUrl: '', leftLogoOriginalUrl: '' }
                          );
                          onNotify(`تم مسح ${slot.title} — اضغط حفظ لتأكيد ترك المكان فارغاً`);
                        }}
                        className="min-h-[36px] px-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="حذف الشعار"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-white border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#64748B] font-semibold">
              {currentLogos.updatedAt
                ? `آخر حفظ: ${currentLogos.updatedAt}`
                : 'المعاينة المباشرة قبل الحفظ — اضغط حفظ لتطبيق الشعارات فوراً'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-4 rounded-lg bg-[#F1F5F9] border border-[#CBD5E1] font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[38px] px-5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Save className="w-4 h-4" />
                <span>حفظ الشعارات واعتمادها</span>
                <CheckCircle2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
