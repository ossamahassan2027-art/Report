import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Copy,
  Crop,
  ImagePlus,
  Italic,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Underline,
  Unlock,
  X,
} from 'lucide-react';
import {
  CertCanvasElement,
  CertificateTemplateDef,
  CORE_ELEMENT_LABELS,
  CoreBlockStyleOverride,
  CoreElementKey,
} from '../types/certificates';
import { CV_FONT_OPTIONS, CvFontId } from '../types/cv';
import { SmartImageEnhancerModal } from './SmartImageEnhancerModal';

export type ModalTabId = 'text' | 'font' | 'geometry' | 'image' | 'extra';

export interface UnifiedModalDraft {
  source: 'core' | 'free';
  coreKey?: CoreElementKey;
  freeId?: string;
  label: string;
  text: string;
  titlePrefix?: string;
  fontSizePx: number;
  fontId: CvFontId;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'right' | 'center' | 'left';
  rotationDeg: number;
  locked: boolean;
  zIndex: number;
  dxPercent: number;
  dyPercent: number;
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  scale: number;
  opacity: number;
  frameBorder: boolean;
  frameColor: string;
  imageDataUrl: string;
  originalImageDataUrl: string;
  hidden: boolean;
}

interface CertificateElementModalProps {
  isOpen: boolean;
  initialTab?: ModalTabId;
  draft: UnifiedModalDraft | null;
  template: CertificateTemplateDef;
  isStatement: boolean;
  onClose: () => void;
  onSave: (updated: UnifiedModalDraft, applyScope: 'current' | 'single' | 'all') => void;
  onDelete: (updated: UnifiedModalDraft) => void;
  onDuplicate: (updated: UnifiedModalDraft) => void;
}

const COLOR_SWATCHES = [
  '#1A237E',
  '#B71C1C',
  '#000000',
  '#0F172A',
  '#1E3A8A',
  '#065F46',
  '#D97706',
  '#7C3AED',
  '#0284C7',
  '#881337',
];

function getContextualPhrases(
  draft: UnifiedModalDraft,
  isStatement: boolean
): { presets: string[]; altVariants: string[] } {
  const key = draft.coreKey;
  if (key === 'header-title') {
    return {
      presets: isStatement
        ? [
            'إفادة خبرة',
            'إفادة عمل رسمية',
            'إفادة حضور وتدريب',
            'إفادة لمن يهمه الأمر',
            'شهادة خبرة وممارسة مهنية',
          ]
        : [
            'شهادة شكر وتقدير',
            'شهادة اجتياز دورة تدريبية',
            'شهادة تفوق وتميّز',
            'شهادة حضور ورشة عمل',
            'شهادة خبرة مهنية معتمدة',
          ],
      altVariants: [
        isStatement ? 'إفادة خبرة مهنية معتمدة' : 'شهادة تقدير ووسام تميّز',
        isStatement ? 'إفادة ممارسة وعمل رسمية' : 'شهادة إتمام البرنامج التأهيلي',
        isStatement ? 'إفادة رسمية صادرة من الإدارة' : 'شهادة مشاركة وتكريم',
      ],
    };
  }
  if (key === 'intro-line') {
    return {
      presets: [
        'تتشرف مديرية الشباب والرياضة بمحافظة البحيرة بأن تفيد بأن:',
        'تشهد إدارة المركز الشامل لرعاية الطفل بأن السيد / السيدة:',
        'تفيد إدارة المركز والتدريب بأن المذكور أدناه:',
        'تُمنح هذه الشهادة بكل فخر وتقدير إلى:',
        'إلى من يهمه الأمر — تفيد الإدارة بأن:',
      ],
      altVariants: [
        'تشهد الإدارة المختصة وتفيد بأن السيد / السيدة:',
        'تتقدم مديرية الشباب والرياضة والإدارة الفنية بالإفادة بأن:',
        'نُقر ونشهد بأن الزميل / الزميلة المذكور بالبيانات:',
      ],
    };
  }
  if (key === 'closing-line') {
    return {
      presets: [
        'وتفضلوا بقبول فائق الاحترام والتقدير',
        'وقد حُررت هذه الإفادة بناءً على الطلب لتقديمها لمن يهمه الأمر',
        'مع أطيب التمنيات بدوام التوفيق والتميز المهني',
        'تحريراً في التاريخ الموضح أعلاه',
        'صادرة ومعتمدة من الإدارة الرسمية بالمركز',
      ],
      altVariants: [
        'ولكم منا جزيل الشكر وعظيم التقدير والاحترام',
        'وقد أُعطيت هذه الوثيقة رسمياً دون أدنى مسؤولية على الجهة المصدرة',
        'سائلين المولى عز وجل دوام التقدم والنجاح المستمر',
      ],
    };
  }
  if (key === 'signer') {
    return {
      presets: [
        'د / أيمن الجمال',
        'أ/ أسامة حسن الصماد',
        'مدير عام المديرية / د. أيمن الجمال',
        'المدير الفني والإداري للمركز / أ. أسامة الصماد',
        'رئيس مجلس الإدارة والمشرف العام',
      ],
      altVariants: [
        'يُعتمد: د / أيمن الجمال — مدير عام المديرية',
        'المشرف الفني والمدير الإداري: أ/ أسامة الصماد',
        'توقيع الإدارة المعتمدة بالمديرية',
      ],
    };
  }
  if (key === 'body-before') {
    return {
      presets: [
        'يعمل بمركز التأهيل والتخاطب لذوي القدرات والهمم التابع لمركز شباب الإعدادية',
        'قد حضر واجتاز البرنامج التدريبي والتأهيلي المعتمد في مجال:',
        'قد عمل لدينا بكل كفاءة وإخلاص وتفانٍ في تخصص:',
        'قد أتم بنجاح خطة التدريب العملي والتقييم الميداني في:',
        'ينتظم بالمركز الشامل لرعاية الطفل والتأهيل التخصصي في:',
      ],
      altVariants: [
        'يعمل بمركز التأهيل والتخاطب لذوي القدرات والهمم (مركز شباب الإعدادية) بكفاءة عالية',
        'يؤدي مهامه الإشرافية والتأهيلية بمركز التأهيل والتخاطب المعتمد',
        'أتم التدريب والممارسة التطبيقية تحت الإشراف الفني الكامل',
      ],
    };
  }
  return {
    presets: [
      'بالتعاون المشترك بين مديرية الشباب والرياضة بالبحيرة وهيئة زايد العليا لأصحاب الهمم',
      'تقديراً للجهود المخلصة والعطاء المهني المتميز',
      'صادرة بتاريخ اليوم وموثقة بالرقم التسلسلي ورمز QR',
      'معتمد ومختوم بختم المركز الشامل لرعاية الطفل بدمنهور',
      'بإشراف وحدة الجودة والتدريب وتأهيل الكوادر',
    ],
    altVariants: [
      `${draft.text} (صيغة رسمية موثقة)`,
      `نثمن التزامكم وجهودكم المستمرة في تطوير العمل التأهيلي.`,
      `وثيقة صادرة عن الإدارة العامة المعتمدة برقم توثيق إلكتروني.`,
    ],
  };
}

export const CertificateElementModal: React.FC<CertificateElementModalProps> = ({
  isOpen,
  initialTab,
  draft,
  isStatement,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}) => {
  const [localDraft, setLocalDraft] = useState<UnifiedModalDraft | null>(draft);
  const [activeTab, setActiveTab] = useState<ModalTabId>('text');
  const [variantIndex, setVariantIndex] = useState<number>(0);
  const [showPresets, setShowPresets] = useState<boolean>(false);

  // Image cropping & smart image enhancement state
  const [cropOpen, setCropOpen] = useState<boolean>(false);
  const [enhancerOpen, setEnhancerOpen] = useState<boolean>(false);
  const [cropBox, setCropBox] = useState<{ x: number; y: number; w: number; h: number }>({
    x: 10,
    y: 10,
    w: 80,
    h: 80,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLocalDraft(draft);
    setVariantIndex(0);
    setShowPresets(false);
    setCropOpen(false);
    setCropBox({ x: 10, y: 10, w: 80, h: 80 });
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (draft) {
      const isImg =
        draft.coreKey === 'right-logo' ||
        draft.coreKey === 'left-logo' ||
        draft.coreKey === 'stamp' ||
        draft.coreKey === 'qr' ||
        (draft.source === 'free' &&
          (draft.imageDataUrl.length > 0 ||
            draft.label.includes('صورة') ||
            draft.label.includes('شعار')));
      setActiveTab(isImg ? 'image' : 'text');
    }
  }, [draft, initialTab, isOpen]);

  if (!isOpen || !localDraft) return null;

  const contextual = getContextualPhrases(localDraft, isStatement);

  const patchDraft = (patch: Partial<UnifiedModalDraft>) => {
    setLocalDraft((prev) => (prev ? { ...prev, ...patch } : null));
  };

  const handleImageFileSelected = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        patchDraft({
          imageDataUrl: reader.result,
          originalImageDataUrl: localDraft.originalImageDataUrl || reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const applyCanvasCrop = () => {
    if (!localDraft.imageDataUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sx = Math.round((cropBox.x / 100) * img.naturalWidth);
      const sy = Math.round((cropBox.y / 100) * img.naturalHeight);
      const sw = Math.max(10, Math.round((cropBox.w / 100) * img.naturalWidth));
      const sh = Math.max(10, Math.round((cropBox.h / 100) * img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const croppedUrl = canvas.toDataURL('image/png');
      patchDraft({ imageDataUrl: croppedUrl });
      setCropOpen(false);
    };
    img.src = localDraft.imageDataUrl;
  };

  const TABS: { id: ModalTabId; label: string }[] = [
    { id: 'text', label: '✏️ النص' },
    { id: 'font', label: '🔠 الخط' },
    { id: 'geometry', label: '📐 الحجم والمكان' },
    { id: 'image', label: '🖼️ الصورة' },
    { id: 'extra', label: '⚙️ إضافي' },
  ];

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFileSelected(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-[560px] bg-white rounded-t-2xl md:rounded-2xl shadow-2xl border border-[#CBD5E1] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Mobile Pull Handle */}
        <div className="md:hidden flex justify-center pt-2 pb-1 bg-[#F8FAFC]">
          <div className="w-12 h-1.5 rounded-full bg-[#CBD5E1]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-[#0F172A] truncate">
                تعديل: {localDraft.label}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  localDraft.source === 'core'
                    ? 'bg-[#DBEAFE] text-[#1E3A8A]'
                    : 'bg-[#EDE9FE] text-[#5B21B6]'
                }`}
              >
                {localDraft.source === 'core' ? 'بند أساسي' : 'عنصر حر'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] m-0">
              عدّل بحرية أو اضغط «حفظ التعديل» لتطبيق التغييرات فوراً على الشهادة
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 5 Tabs Bar */}
        <div className="flex items-center gap-1 px-3 py-2 bg-white border-b border-[#E2E8F0] overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === t.id
                  ? 'bg-[#1A237E] text-white'
                  : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
          {/* TAB 1: TEXT */}
          {activeTab === 'text' && (
            <div className="space-y-3">
              {localDraft.coreKey === 'recipient-name' && (
                <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
                  <label className="block font-bold text-[#1E3A8A]">
                    اللقب (اختياري — يُترك فارغاً إذا أردت إظهار الاسم فقط):
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={localDraft.titlePrefix || ''}
                      onChange={(e) => patchDraft({ titlePrefix: e.target.value })}
                      placeholder="بدون لقب (مثال: د / أو أ / أو م /)"
                      className="flex-1 min-w-[160px] min-h-[34px] px-2.5 border border-[#93C5FD] rounded-lg bg-white font-bold"
                    />
                    {['د /', 'أ /', 'م /', 'م. /', 'أستاذ /', 'أستاذة /', 'السيد /'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => patchDraft({ titlePrefix: preset })}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          (localDraft.titlePrefix || '').trim() === preset
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                            : 'bg-white text-[#1E3A8A] border-[#CBD5E1]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => patchDraft({ titlePrefix: '' })}
                      className="px-2 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-[11px] font-bold cursor-pointer"
                    >
                      بدون لقب
                    </button>
                  </div>
                </div>
              )}
              <div>
                <label className="block font-bold text-[#0F172A] mb-1.5">
                  النص / المحتوى الحالي:
                </label>
                <textarea
                  rows={3}
                  value={localDraft.text}
                  onChange={(e) => patchDraft({ text: e.target.value })}
                  placeholder="اكتب النص أو اتركه فارغاً للعناصر المصورة..."
                  className="w-full p-2.5 border border-[#CBD5E1] rounded-xl text-sm font-semibold focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextVariant =
                      contextual.altVariants[
                        variantIndex % contextual.altVariants.length
                      ];
                    patchDraft({ text: nextVariant });
                    setVariantIndex((i) => i + 1);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>✨ توليد صيغة أخرى ({(variantIndex % 3) + 1}/3)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPresets((p) => !p)}
                  className="min-h-[36px] px-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>💡 اختيارات جاهزة (5)</span>
                </button>
              </div>

              {showPresets && (
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                  <div className="font-bold text-[#475569]">
                    اختر صياغة جاهزة للاستبدال الفوري:
                  </div>
                  {contextual.presets.map((presetText, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => patchDraft({ text: presetText })}
                      className="w-full text-right p-2 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF] font-semibold text-[#0F172A] cursor-pointer"
                    >
                      {presetText}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FONT & COLOR */}
          {activeTab === 'font' && (
            <div className="space-y-4">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1.5">
                  نوع الخط (10 خطوط عربية ورسمية):
                </label>
                <select
                  value={localDraft.fontId}
                  onChange={(e) =>
                    patchDraft({ fontId: e.target.value as CvFontId })
                  }
                  className="w-full min-h-[38px] px-3 border border-[#CBD5E1] rounded-xl bg-white font-bold"
                >
                  {CV_FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-[#0F172A]">حجم الخط (px):</label>
                  <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] font-black">
                    {localDraft.fontSizePx} px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({
                        fontSizePx: Math.max(10, localDraft.fontSizePx - 2),
                      })
                    }
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="range"
                    min={10}
                    max={72}
                    value={localDraft.fontSizePx}
                    onChange={(e) =>
                      patchDraft({ fontSizePx: Number(e.target.value) })
                    }
                    className="flex-1 accent-[#1A237E]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({
                        fontSizePx: Math.min(72, localDraft.fontSizePx + 2),
                      })
                    }
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1.5">
                  لون العنصر:
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => patchDraft({ color: sw })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        localDraft.color.toLowerCase() === sw.toLowerCase()
                          ? 'border-[#2563EB] scale-110 ring-2 ring-[#93C5FD]'
                          : 'border-white shadow'
                      }`}
                      style={{ backgroundColor: sw }}
                      title={sw}
                    />
                  ))}
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] cursor-pointer font-bold">
                    <span>لون مخصص</span>
                    <input
                      type="color"
                      value={localDraft.color}
                      onChange={(e) => patchDraft({ color: e.target.value })}
                      className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1.5">
                    نمط الخط:
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => patchDraft({ bold: !localDraft.bold })}
                      className={`flex-1 min-h-[36px] rounded-lg border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        localDraft.bold
                          ? 'bg-[#1A237E] text-white border-[#1A237E]'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      <Bold className="w-4 h-4" />
                      <span>عريض</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => patchDraft({ italic: !localDraft.italic })}
                      className={`flex-1 min-h-[36px] rounded-lg border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        localDraft.italic
                          ? 'bg-[#1A237E] text-white border-[#1A237E]'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      <Italic className="w-4 h-4" />
                      <span>مائل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({ underline: !localDraft.underline })
                      }
                      className={`flex-1 min-h-[36px] rounded-lg border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        localDraft.underline
                          ? 'bg-[#1A237E] text-white border-[#1A237E]'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      <Underline className="w-4 h-4" />
                      <span>تسطير</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#0F172A] mb-1.5">
                    المحاذاة:
                  </label>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['right', 'يمين', AlignRight],
                        ['center', 'وسط', AlignCenter],
                        ['left', 'يسار', AlignLeft],
                      ] as const
                    ).map(([al, lbl, Icon]) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => patchDraft({ align: al })}
                        className={`flex-1 min-h-[36px] rounded-lg border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                          localDraft.align === al
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white border-[#CBD5E1]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{lbl}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SIZE, ZOOM, POSITION & ROTATION */}
          {activeTab === 'geometry' && (
            <div className="space-y-4">
              {/* Scale / Zoom Controls (- تصغير / + تكبير / Slider) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-[#0F172A]">
                    مقياس الحجم الكلي (التكبير والتصغير):
                  </label>
                  <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] font-black">
                    {Math.round(localDraft.scale * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({
                        scale: Math.max(0.5, Number((localDraft.scale - 0.1).toFixed(2))),
                      })
                    }
                    className="px-3 min-h-[36px] rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>تصغير</span>
                  </button>
                  <input
                    type="range"
                    min={50}
                    max={200}
                    value={Math.round(localDraft.scale * 100)}
                    onChange={(e) =>
                      patchDraft({ scale: Number(e.target.value) / 100 })
                    }
                    className="flex-1 accent-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({
                        scale: Math.min(2.0, Number((localDraft.scale + 0.1).toFixed(2))),
                      })
                    }
                    className="px-3 min-h-[36px] rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>تكبير</span>
                  </button>
                </div>
              </div>

              {/* Width Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#0F172A]">العرض النسبي (%):</label>
                  <span className="font-bold text-[#475569]">
                    {Math.round(localDraft.widthPercent)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={92}
                  value={Math.round(localDraft.widthPercent)}
                  onChange={(e) =>
                    patchDraft({ widthPercent: Number(e.target.value) })
                  }
                  className="w-full accent-[#1A237E]"
                />
              </div>

              {/* Exact Position Coordinates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    {localDraft.source === 'core'
                      ? 'الإزاحة الأفقية X (%):'
                      : 'الموضع الأفقي X (%):'}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    value={
                      localDraft.source === 'core'
                        ? localDraft.dxPercent
                        : localDraft.xPercent
                    }
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      if (localDraft.source === 'core') {
                        patchDraft({ dxPercent: Math.max(-45, Math.min(45, v)) });
                      } else {
                        patchDraft({ xPercent: Math.max(2, Math.min(95, v)) });
                      }
                    }}
                    className="w-full min-h-[36px] px-2.5 border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    {localDraft.source === 'core'
                      ? 'الإزاحة الرأسية Y (%):'
                      : 'الموضع الرأسي Y (%):'}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    value={
                      localDraft.source === 'core'
                        ? localDraft.dyPercent
                        : localDraft.yPercent
                    }
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      if (localDraft.source === 'core') {
                        patchDraft({ dyPercent: Math.max(-45, Math.min(45, v)) });
                      } else {
                        patchDraft({ yPercent: Math.max(2, Math.min(95, v)) });
                      }
                    }}
                    className="w-full min-h-[36px] px-2.5 border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              {/* Rotation Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#0F172A]">زاوية التدوير:</label>
                  <span className="font-bold text-[#475569]">
                    {localDraft.rotationDeg}°
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({ rotationDeg: localDraft.rotationDeg - 15 })
                    }
                    className="p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={localDraft.rotationDeg}
                    onChange={(e) =>
                      patchDraft({ rotationDeg: Number(e.target.value) })
                    }
                    className="flex-1 accent-[#7C3AED]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({ rotationDeg: localDraft.rotationDeg + 15 })
                    }
                    className="p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => patchDraft({ rotationDeg: 0 })}
                    className="px-2 py-1.5 rounded-lg border border-[#CBD5E1] text-[11px] font-bold cursor-pointer"
                  >
                    0°
                  </button>
                </div>
              </div>

              {/* Quick Alignment & Reset Place */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    localDraft.source === 'core'
                      ? patchDraft({ dxPercent: 0, align: 'center' })
                      : patchDraft({ xPercent: 50, align: 'center' })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold cursor-pointer"
                >
                  توسيط أفقي
                </button>
                <button
                  type="button"
                  onClick={() =>
                    localDraft.source === 'core'
                      ? patchDraft({ dxPercent: 20, align: 'right' })
                      : patchDraft({ xPercent: 80, align: 'right' })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] font-bold cursor-pointer"
                >
                  محاذاة يمين
                </button>
                <button
                  type="button"
                  onClick={() =>
                    localDraft.source === 'core'
                      ? patchDraft({ dxPercent: -20, align: 'left' })
                      : patchDraft({ xPercent: 20, align: 'left' })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] font-bold cursor-pointer"
                >
                  محاذاة يسار
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patchDraft({
                      dxPercent: 0,
                      dyPercent: 0,
                      scale: 1,
                      rotationDeg: 0,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-bold cursor-pointer"
                >
                  ↩️ رجع مكانه الأصلي
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: IMAGE & INTERACTIVE CROP */}
          {activeTab === 'image' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#1A237E] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>رفع صورة جديدة من جهازي</span>
                </button>

                {localDraft.imageDataUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEnhancerOpen(true)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>✨ تحسين ذكي</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCropOpen((p) => !p)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Crop className="w-4 h-4" />
                      <span>✂️ قص الصورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          scale: Math.max(0.5, Number((localDraft.scale - 0.1).toFixed(2))),
                        })
                      }
                      className="px-2.5 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold cursor-pointer"
                    >
                      تصغير
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          scale: Math.min(2.0, Number((localDraft.scale + 0.1).toFixed(2))),
                        })
                      }
                      className="px-2.5 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold cursor-pointer"
                    >
                      تكبير
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          rotationDeg: (localDraft.rotationDeg + 90) % 360,
                        })
                      }
                      className="px-2.5 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold cursor-pointer"
                    >
                      تدوير 90°
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          imageDataUrl: localDraft.originalImageDataUrl || '',
                          scale: 1,
                          rotationDeg: 0,
                          opacity: 1,
                        })
                      }
                      className="px-2.5 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] font-bold cursor-pointer"
                    >
                      استعادة الصورة الأصلية
                    </button>
                  </>
                )}
              </div>

              {localDraft.imageDataUrl ? (
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                  <div className="relative mx-auto max-w-[280px] rounded-lg overflow-hidden bg-white border border-[#CBD5E1] p-2">
                    <img
                      src={localDraft.imageDataUrl}
                      alt={localDraft.label}
                      className="w-full max-h-[180px] object-contain mx-auto"
                      style={{
                        opacity: localDraft.opacity,
                        transform: `rotate(${localDraft.rotationDeg}deg)`,
                        border: localDraft.frameBorder
                          ? `2px solid ${localDraft.frameColor}`
                          : 'none',
                      }}
                    />
                    {cropOpen && (
                      <div
                        className="absolute border-2 border-[#2563EB] bg-[#2563EB]/15 pointer-events-none"
                        style={{
                          left: `${cropBox.x}%`,
                          top: `${cropBox.y}%`,
                          width: `${cropBox.w}%`,
                          height: `${cropBox.h}%`,
                        }}
                      />
                    )}
                  </div>

                  {cropOpen && (
                    <div className="p-3 rounded-lg bg-white border border-[#93C5FD] space-y-2">
                      <div className="font-bold text-[#1E3A8A] flex items-center gap-1">
                        <Scissors className="w-3.5 h-3.5" />
                        <span>حدّد إطار القص بدقة من الصورة:</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] font-bold">
                          من اليسار ({cropBox.x}%):
                          <input
                            type="range"
                            min={0}
                            max={75}
                            value={cropBox.x}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, x: Number(e.target.value) }))
                            }
                            className="w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="text-[11px] font-bold">
                          من الأعلى ({cropBox.y}%):
                          <input
                            type="range"
                            min={0}
                            max={75}
                            value={cropBox.y}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, y: Number(e.target.value) }))
                            }
                            className="w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="text-[11px] font-bold">
                          العرض ({cropBox.w}%):
                          <input
                            type="range"
                            min={15}
                            max={100 - cropBox.x}
                            value={cropBox.w}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, w: Number(e.target.value) }))
                            }
                            className="w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="text-[11px] font-bold">
                          الارتفاع ({cropBox.h}%):
                          <input
                            type="range"
                            min={15}
                            max={100 - cropBox.y}
                            value={cropBox.h}
                            onChange={(e) =>
                              setCropBox((c) => ({ ...c, h: Number(e.target.value) }))
                            }
                            className="w-full accent-[#2563EB]"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={applyCanvasCrop}
                        className="w-full min-h-[34px] rounded-lg bg-[#059669] text-white font-bold cursor-pointer"
                      >
                        ✓ اعتماد القص وتحديث الصورة
                      </button>
                    </div>
                  )}

                  {/* Opacity + Image Frame */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="flex justify-between font-bold mb-1">
                        <span>الشفافية:</span>
                        <span>{Math.round(localDraft.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={Math.round(localDraft.opacity * 100)}
                        onChange={(e) =>
                          patchDraft({ opacity: Number(e.target.value) / 100 })
                        }
                        className="w-full accent-[#1A237E]"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-3">
                      <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={localDraft.frameBorder}
                          onChange={(e) =>
                            patchDraft({ frameBorder: e.target.checked })
                          }
                          className="accent-[#1A237E]"
                        />
                        <span>إطار حول الصورة</span>
                      </label>
                      {localDraft.frameBorder && (
                        <input
                          type="color"
                          value={localDraft.frameColor}
                          onChange={(e) =>
                            patchDraft({ frameColor: e.target.value })
                          }
                          className="w-6 h-6 border-0 cursor-pointer"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-center space-y-2">
                  <div className="font-bold">
                    لا توجد صورة مرفوعة حالياً لهذا البند — يمكنك رفع شعار أو ختم حقيقي من جهازك مباشرة.
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-[#D97706] text-white font-bold cursor-pointer"
                  >
                    اختيار صورة من الجهاز
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: EXTRA (COPY, DELETE/HIDE, LOCK, Z-INDEX) */}
          {activeTab === 'extra' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onDuplicate(localDraft);
                  onClose();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>نسخ العنصر</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDelete(localDraft);
                  onClose();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {localDraft.source === 'core'
                    ? localDraft.hidden
                      ? 'إظهار العنصر مجدداً'
                      : 'إخفاء العنصر من الشهادة'
                    : 'حذف العنصر نهائياً'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => patchDraft({ locked: !localDraft.locked })}
                className={`min-h-[40px] px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                  localDraft.locked
                    ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A]'
                }`}
              >
                {localDraft.locked ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>مقفول 🔒 (اضغط لفك القفل)</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>قفل المكان</span>
                  </>
                )}
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => patchDraft({ zIndex: localDraft.zIndex + 2 })}
                  className="flex-1 min-h-[40px] px-2 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span>للأمام</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patchDraft({ zIndex: Math.max(1, localDraft.zIndex - 2) })
                  }
                  className="flex-1 min-h-[40px] px-2 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                  <span>للخلف</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Fixed Bottom Bar */}
        <div className="p-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSave(localDraft, 'current')}
              className="min-h-[38px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>💾 حفظ التعديل</span>
            </button>
            <button
              type="button"
              onClick={() => onSave(localDraft, 'single')}
              className="min-h-[38px] px-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold cursor-pointer"
            >
              تطبيق على هذه الشهادة فقط
            </button>
            <button
              type="button"
              onClick={() => onSave(localDraft, 'all')}
              className="min-h-[38px] px-3 rounded-xl bg-[#1A237E] text-white font-bold cursor-pointer"
            >
              تطبيق على كل الشهادات
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-[#475569] font-bold cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>

      <SmartImageEnhancerModal
        open={enhancerOpen}
        target={
          localDraft.imageDataUrl
            ? {
                label: localDraft.label,
                currentDataUrl: localDraft.imageDataUrl,
                originalDataUrl: localDraft.originalImageDataUrl,
              }
            : null
        }
        onClose={() => setEnhancerOpen(false)}
        onSaveEnhanced={(enhancedUrl, preservedOriginal) => {
          patchDraft({
            imageDataUrl: enhancedUrl,
            originalImageDataUrl: localDraft.originalImageDataUrl || preservedOriginal,
          });
          setEnhancerOpen(false);
        }}
        onRestoreOriginal={(origUrl) => {
          patchDraft({ imageDataUrl: origUrl });
          setEnhancerOpen(false);
        }}
      />
    </div>
  );
};

export function buildCoreBlockDraft(
  key: CoreElementKey,
  template: CertificateTemplateDef,
  textValue: string,
  imageDataUrl: string,
  override?: CoreBlockStyleOverride
): UnifiedModalDraft {
  const s = template.style;
  const defaultColor =
    key === 'header-title' || key === 'signer' || key === 'serial'
      ? s.titleColor
      : key === 'recipient-name' || key === 'recipient-role'
        ? '#000000'
        : key === 'stars'
          ? '#F59E0B'
          : s.bodyTextColor;
  const defaultFontSize =
    key === 'header-title'
      ? 42
      : key === 'recipient-name'
        ? 30
        : key === 'intro-line'
          ? 20
          : key === 'recipient-role'
            ? 20
            : key === 'body-before'
              ? 19
              : key === 'body-after'
                ? 17
                : key === 'closing-line'
                  ? 18
                  : key === 'signer'
                    ? 17
                    : 14;

  return {
    source: 'core',
    coreKey: key,
    label: CORE_ELEMENT_LABELS[key],
    text: override?.textOverride ?? textValue,
    fontSizePx: override?.fontSizePx ?? defaultFontSize,
    fontId: override?.fontId ?? (key === 'header-title' ? 'amiri' : 'cairo'),
    color: override?.color ?? defaultColor,
    bold: override?.bold ?? true,
    italic: override?.italic ?? false,
    underline: override?.underline ?? false,
    align: override?.align ?? 'center',
    rotationDeg: override?.rotationDeg ?? 0,
    locked: override?.locked ?? false,
    zIndex: override?.zIndex ?? 10,
    dxPercent: override?.dxPercent ?? 0,
    dyPercent: override?.dyPercent ?? 0,
    xPercent: 50,
    yPercent: 50,
    widthPercent: override?.widthPercent ?? 80,
    scale: override?.scale ?? 1,
    opacity: override?.opacity ?? 1,
    frameBorder: override?.frameBorder ?? false,
    frameColor: override?.frameColor ?? s.innerBorderColor,
    imageDataUrl: override?.imageDataUrl ?? imageDataUrl,
    originalImageDataUrl: imageDataUrl,
    hidden: override?.hidden ?? false,
  };
}

export function buildFreeElementDraft(el: CertCanvasElement): UnifiedModalDraft {
  return {
    source: 'free',
    freeId: el.id,
    label: el.label,
    text: el.text,
    fontSizePx: el.fontSizePx,
    fontId: el.fontId,
    color: el.color,
    bold: el.bold,
    italic: el.italic,
    underline: el.underline,
    align: el.align,
    rotationDeg: el.rotationDeg,
    locked: el.locked,
    zIndex: el.zIndex,
    dxPercent: 0,
    dyPercent: 0,
    xPercent: el.xPercent,
    yPercent: el.yPercent,
    widthPercent: el.widthPercent,
    scale: 1,
    opacity: el.opacity ?? 1,
    frameBorder: el.frameBorder ?? false,
    frameColor: el.frameColor ?? '#1A237E',
    imageDataUrl: el.imageDataUrl ?? '',
    originalImageDataUrl: el.imageDataUrl ?? '',
    hidden: false,
  };
}
