import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crop,
  ImagePlus,
  Palette,
  RotateCcw,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE } from '../data/certificateTemplates';
import {
  CertificateKind,
  CertificateTemplateDef,
} from '../types/certificates';
import { SmartImageEnhancerModal } from './SmartImageEnhancerModal';

interface TemplateCreatorModalProps {
  isOpen: boolean;
  existingTemplates: CertificateTemplateDef[];
  onClose: () => void;
  onCreateTemplate: (tpl: CertificateTemplateDef) => void;
}

type CreatorMode = 'upload-image' | 'blank' | 'clone';

export const TemplateCreatorModal: React.FC<TemplateCreatorModalProps> = ({
  isOpen,
  existingTemplates,
  onClose,
  onCreateTemplate,
}) => {
  const [mode, setMode] = useState<CreatorMode>('upload-image');
  const [tplName, setTplName] = useState<string>('');
  const [tplKind, setTplKind] = useState<CertificateKind>('statement');
  const [tplDesc, setTplDesc] = useState<string>('');
  const [cloneSourceId, setCloneSourceId] = useState<string>(
    OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE.id
  );
  const [uploadedBgUrl, setUploadedBgUrl] = useState<string>('');
  const [originalUploadedBgUrl, setOriginalUploadedBgUrl] = useState<string>('');
  const [bgEnhancerOpen, setBgEnhancerOpen] = useState<boolean>(false);
  const [useBgAsCanvas, setUseBgAsCanvas] = useState<boolean>(false);

  // Interactive cropper to extract Right Logo / Left Logo / Stamp from uploaded template photo
  const [cropTarget, setCropTarget] = useState<'right' | 'left' | null>(null);
  const [cropBox, setCropBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  }>({ x: 75, y: 5, w: 18, h: 20 });
  const [croppedRightLogo, setCroppedRightLogo] = useState<string>('');
  const [croppedLeftLogo, setCroppedLeftLogo] = useState<string>('');

  const [blankBorderColor, setBlankBorderColor] = useState<string>('#1A237E');
  const [blankAccentColor, setBlankAccentColor] = useState<string>('#F59E0B');
  const [blankBgColor, setBlankBgColor] = useState<string>('#FFFFFF');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const bgInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleUploadTemplatePhoto = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedBgUrl(reader.result);
        setOriginalUploadedBgUrl('');
        setUseBgAsCanvas(true);
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const applyExtractLogoCrop = () => {
    if (!uploadedBgUrl || !cropTarget) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sx = Math.round((cropBox.x / 100) * img.naturalWidth);
      const sy = Math.round((cropBox.y / 100) * img.naturalHeight);
      const sw = Math.max(12, Math.round((cropBox.w / 100) * img.naturalWidth));
      const sh = Math.max(12, Math.round((cropBox.h / 100) * img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const dataUrl = canvas.toDataURL('image/png');
      if (cropTarget === 'right') setCroppedRightLogo(dataUrl);
      else setCroppedLeftLogo(dataUrl);
      setCropTarget(null);
    };
    img.src = uploadedBgUrl;
  };

  const handleSave = () => {
    const cleanName = tplName.trim();
    if (!cleanName) {
      setErrorMsg('يرجى إدخال اسم للقالب الجديد أولاً');
      return;
    }

    const baseSource =
      existingTemplates.find((t) => t.id === cloneSourceId) ||
      OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE;

    if (mode === 'clone') {
      const created: CertificateTemplateDef = {
        ...baseSource,
        id: `custom-tpl-${Date.now()}`,
        name: cleanName,
        description: tplDesc.trim() || baseSource.description,
        kind: tplKind,
        isDefaultOfficial: false,
        isCustomSaved: true,
        defaultElements: [...(baseSource.defaultElements || [])],
        coreBlocks: baseSource.coreBlocks ? { ...baseSource.coreBlocks } : undefined,
      };
      onCreateTemplate(created);
      onClose();
      return;
    }

    if (mode === 'blank') {
      const created: CertificateTemplateDef = {
        id: `custom-blank-${Date.now()}`,
        name: cleanName,
        description: tplDesc.trim() || 'قالب مصمم من الصفر — لوحة بيضاء مرنة',
        kind: tplKind,
        isDefaultOfficial: false,
        isCustomSaved: true,
        isBlankCustom: true,
        backgroundColor: blankBgColor,
        headerTitle: tplKind === 'statement' ? 'إفادة رسمية' : 'شهادة تقدير',
        subtitle: '',
        introLine:
          tplKind === 'statement'
            ? 'تفيد إدارة المركز / الجهة الرسمية بأن:'
            : 'تُمنح هذه الشهادة بكل فخر وتقدير إلى:',
        bodyParagraphBeforeName: 'يعمل / يشارك بفعالية في:',
        bodyParagraphAfterRole:
          'تم تحرير هذه الوثيقة بناءً على البيانات المعتمدة وتُعد صالحة للتقديم رسمياً.',
        closingLine: 'وتفضلوا بقبول فائق الاحترام والتقدير',
        signerTitle: 'المدير المسؤول /',
        signerName: 'أ / أسامة الصماد',
        rightEntityTitle: 'الجهة المصدرة',
        rightEntitySub: 'الإدارة العامة',
        leftEntityTitle: 'وحدة الجودة والتوثيق',
        leftEntitySub: 'معتمد إلكترونياً',
        rightLogoDataUrl: '',
        leftLogoDataUrl: '',
        style: {
          variant: 'statement-general',
          outerBorderColor: '#0F172A',
          innerBorderColor: blankBorderColor,
          accentColor: blankAccentColor,
          secondaryAccent: blankAccentColor,
          titleColor: blankBorderColor,
          bodyTextColor: '#0F172A',
          showCornerTriangles: false,
          roundedInnerPx: 24,
          showStarsRow: tplKind === 'certificate',
          starsCount: tplKind === 'certificate' ? 5 : 0,
        },
        defaultElements: [],
      };
      onCreateTemplate(created);
      onClose();
      return;
    }

    // mode === 'upload-image'
    const created: CertificateTemplateDef = {
      ...OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE,
      id: `custom-img-${Date.now()}`,
      name: cleanName,
      description: tplDesc.trim() || 'قالب مستورد من صورة رسمية حقيقية',
      kind: tplKind,
      isDefaultOfficial: false,
      isCustomSaved: true,
      backgroundImageDataUrl: useBgAsCanvas ? uploadedBgUrl : '',
      rightLogoDataUrl: croppedRightLogo,
      leftLogoDataUrl: croppedLeftLogo,
      defaultElements: [],
    };
    onCreateTemplate(created);
    onClose();
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[105] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3"
    >
      <input
        ref={bgInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadTemplatePhoto(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[640px] bg-white rounded-2xl shadow-2xl border border-[#CBD5E1] overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="flex items-center justify-between px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div>
            <h3 className="font-bold text-sm text-[#0F172A] m-0">
              + إضافة قالب جديد (شهادة أو إفادة)
            </h3>
            <p className="text-[11px] text-[#64748B] m-0">
              ارفع صورة قالب رسمي واقص الشعارات منه مباشرة، أو صمّم من الصفر، أو انسخ قالباً موجوداً
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E2E8F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
          {/* 3 Creation Modes */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setMode('upload-image')}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl border font-bold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                mode === 'upload-image'
                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]'
                  : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
              }`}
            >
              <ImagePlus className="w-4 h-4" />
              <span>📸 رفع صورة قالب</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('blank')}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl border font-bold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                mode === 'blank'
                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]'
                  : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>🎨 تصميم من الصفر</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('clone')}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl border font-bold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                mode === 'clone'
                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]'
                  : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
              }`}
            >
              <Copy className="w-4 h-4" />
              <span>📋 نسخ قالب موجود</span>
            </button>
          </div>

          {/* Core Template Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#0F172A] mb-1">
                اسم القالب الجديد *:
              </label>
              <input
                type="text"
                value={tplName}
                onChange={(e) => {
                  setTplName(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="مثال: إفادة تدريب صيفي - مركز التأهيل"
                className="w-full min-h-[36px] px-3 border border-[#CBD5E1] rounded-xl font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0F172A] mb-1">
                النوع:
              </label>
              <select
                value={tplKind}
                onChange={(e) => setTplKind(e.target.value as CertificateKind)}
                className="w-full min-h-[36px] px-3 border border-[#CBD5E1] rounded-xl bg-white font-bold"
              >
                <option value="statement">إفادة رسمية</option>
                <option value="certificate">شهادة تقدير / دورة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#0F172A] mb-1">
              وصف مختصر للقالب:
            </label>
            <input
              type="text"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder="اختياري: وصف الاستخدام أو الجهة..."
              className="w-full min-h-[36px] px-3 border border-[#CBD5E1] rounded-xl"
            />
          </div>

          {/* MODE 1: Upload Image + Interactive Emblem Cropper */}
          {mode === 'upload-image' && (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => bgInputRef.current?.click()}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[#1A237E] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {uploadedBgUrl
                      ? 'تغيير صورة القالب'
                      : 'اختر صورة القالب من جهازك'}
                  </span>
                </button>

                {uploadedBgUrl && (
                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBgAsCanvas}
                      onChange={(e) => setUseBgAsCanvas(e.target.checked)}
                      className="accent-[#1A237E]"
                    />
                    <span>استخدام الصورة كخلفية للقالب</span>
                  </label>
                )}
              </div>

              {uploadedBgUrl && (
                <div className="space-y-2.5">
                  <div className="relative rounded-lg overflow-hidden border border-[#CBD5E1] bg-white">
                    <img
                      src={uploadedBgUrl}
                      alt="معاينة الصورة المرفوعة"
                      className="w-full max-h-[240px] object-contain"
                    />
                    {cropTarget && (
                      <div
                        className="absolute border-2 border-[#EF4444] bg-[#EF4444]/15 pointer-events-none"
                        style={{
                          left: `${cropBox.x}%`,
                          top: `${cropBox.y}%`,
                          width: `${cropBox.w}%`,
                          height: `${cropBox.h}%`,
                        }}
                      />
                    )}
                  </div>

                  {/* Quick Crop + Smart Local Image Enhancer Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBgEnhancerOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>✨ تحسين ذكي لصورة القالب</span>
                    </button>
                    {originalUploadedBgUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedBgUrl(originalUploadedBgUrl);
                          setOriginalUploadedBgUrl('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#F59E0B] text-[#92400E] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>استعادة الأصل</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCropTarget('right');
                        setCropBox({ x: 75, y: 5, w: 20, h: 24 });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      <span>قص الشعار الأيمن من الصورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCropTarget('left');
                        setCropBox({ x: 5, y: 5, w: 20, h: 24 });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      <span>قص الشعار الأيسر من الصورة</span>
                    </button>
                  </div>

                  {cropTarget && (
                    <div className="p-2.5 rounded-lg bg-white border border-[#FCA5A5] space-y-2">
                      <div className="font-bold text-[#B91C1C] flex items-center gap-1">
                        <Scissors className="w-3.5 h-3.5" />
                        <span>
                          ضبط إطار قص{' '}
                          {cropTarget === 'right' ? 'الشعار الأيمن' : 'الشعار الأيسر'}:
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <label className="font-bold">
                          X ({cropBox.x}%):
                          <input
                            type="range"
                            min={0}
                            max={85}
                            value={cropBox.x}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, x: Number(e.target.value) }))
                            }
                            className="w-full"
                          />
                        </label>
                        <label className="font-bold">
                          Y ({cropBox.y}%):
                          <input
                            type="range"
                            min={0}
                            max={85}
                            value={cropBox.y}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, y: Number(e.target.value) }))
                            }
                            className="w-full"
                          />
                        </label>
                        <label className="font-bold">
                          العرض ({cropBox.w}%):
                          <input
                            type="range"
                            min={8}
                            max={100 - cropBox.x}
                            value={cropBox.w}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, w: Number(e.target.value) }))
                            }
                            className="w-full"
                          />
                        </label>
                        <label className="font-bold">
                          الارتفاع ({cropBox.h}%):
                          <input
                            type="range"
                            min={8}
                            max={100 - cropBox.y}
                            value={cropBox.h}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, h: Number(e.target.value) }))
                            }
                            className="w-full"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={applyExtractLogoCrop}
                        className="w-full min-h-[34px] rounded-lg bg-[#059669] text-white font-bold cursor-pointer"
                      >
                        ✓ استخراج الشعار وحفظه في القالب
                      </button>
                    </div>
                  )}

                  {(croppedRightLogo || croppedLeftLogo) && (
                    <div className="flex items-center gap-4 pt-1">
                      {croppedRightLogo && (
                        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded border">
                          <img
                            src={croppedRightLogo}
                            alt="الشعار الأيمن"
                            className="w-10 h-10 object-contain"
                          />
                          <span className="font-bold text-[#065F46]">أيمن ✓</span>
                        </div>
                      )}
                      {croppedLeftLogo && (
                        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded border">
                          <img
                            src={croppedLeftLogo}
                            alt="الشعار الأيسر"
                            className="w-10 h-10 object-contain"
                          />
                          <span className="font-bold text-[#065F46]">أيسر ✓</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODE 2: Design From Blank */}
          {mode === 'blank' && (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-3 gap-3">
              <label className="font-bold flex flex-col gap-1">
                <span>لون الخلفية:</span>
                <input
                  type="color"
                  value={blankBgColor}
                  onChange={(e) => setBlankBgColor(e.target.value)}
                  className="w-full h-9 rounded border cursor-pointer"
                />
              </label>
              <label className="font-bold flex flex-col gap-1">
                <span>لون الإطار والعنوان:</span>
                <input
                  type="color"
                  value={blankBorderColor}
                  onChange={(e) => setBlankBorderColor(e.target.value)}
                  className="w-full h-9 rounded border cursor-pointer"
                />
              </label>
              <label className="font-bold flex flex-col gap-1">
                <span>اللون المساعد:</span>
                <input
                  type="color"
                  value={blankAccentColor}
                  onChange={(e) => setBlankAccentColor(e.target.value)}
                  className="w-full h-9 rounded border cursor-pointer"
                />
              </label>
            </div>
          )}

          {/* MODE 3: Clone Existing */}
          {mode === 'clone' && (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <label className="block font-bold text-[#0F172A]">
                اختر القالب المراد نسخه وتعديله:
              </label>
              <select
                value={cloneSourceId}
                onChange={(e) => setCloneSourceId(e.target.value)}
                className="w-full min-h-[38px] px-3 border border-[#CBD5E1] rounded-xl bg-white font-bold"
              >
                {existingTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-bold">
              ⚠️ {errorMsg}
            </div>
          )}
        </div>

        <div className="p-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[38px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>💾 حفظ القالب وإضافته للقائمة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3 rounded-xl bg-white border border-[#CBD5E1] font-bold cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>

      <SmartImageEnhancerModal
        open={bgEnhancerOpen && Boolean(uploadedBgUrl)}
        target={
          uploadedBgUrl
            ? {
                label: 'صورة القالب المرفوعة',
                currentDataUrl: uploadedBgUrl,
                originalDataUrl: originalUploadedBgUrl || undefined,
              }
            : null
        }
        onClose={() => setBgEnhancerOpen(false)}
        onSaveEnhanced={(enhancedDataUrl, preservedOriginal) => {
          setUploadedBgUrl(enhancedDataUrl);
          setOriginalUploadedBgUrl(preservedOriginal);
        }}
        onRestoreOriginal={(orig) => {
          setUploadedBgUrl(orig);
          setOriginalUploadedBgUrl('');
        }}
      />
    </div>
  );
};
