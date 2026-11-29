import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  BlockFontFamily,
  BlockStyleOverride,
  BlockTextAlign,
  EditTargetDescriptor,
} from '../types/clickEdit';
import { ReportData } from '../types/report';

interface InlineFloatingEditorProps {
  target: EditTargetDescriptor | null;
  currentData: ReportData;
  currentStyle?: BlockStyleOverride;
  buttonRadiusClass: string;
  onClose: () => void;
  onSaveInline: (payload: {
    target: EditTargetDescriptor;
    textValue: string;
    styleOverride: BlockStyleOverride;
    imageDataUrl?: string;
  }) => void;
  onOpenFullModal: (target: EditTargetDescriptor) => void;
}

const QUICK_COLORS = ['#0F172A', '#1E3A8A', '#14532D', '#78350F', '#991B1B', '#7C3AED'];

export const InlineFloatingEditor: React.FC<InlineFloatingEditorProps> = ({
  target,
  currentData,
  currentStyle,
  buttonRadiusClass,
  onClose,
  onSaveInline,
  onOpenFullModal,
}) => {
  const [textVal, setTextVal] = useState('');
  const [fontFamily, setFontFamily] = useState<BlockFontFamily>('default');
  const [fontSizePx, setFontSizePx] = useState<number>(13);
  const [textColor, setTextColor] = useState<string>('');
  const [textAlign, setTextAlign] = useState<BlockTextAlign>('right');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');

  useEffect(() => {
    if (!target) return;
    if (target.dataField && typeof currentData[target.dataField] === 'string') {
      setTextVal(String(currentData[target.dataField] || ''));
    } else {
      setTextVal(target.textValue || '');
    }
    setFontFamily(currentStyle?.fontFamily || 'default');
    setFontSizePx(currentStyle?.fontSizePx || 13);
    setTextColor(currentStyle?.textColor || '');
    setTextAlign(currentStyle?.textAlign || 'right');
    setImageDataUrl(target.imageDataUrl || '');
  }, [target, currentData, currentStyle]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const isComplexStructured =
    target.kind === 'chart' ||
    target.kind === 'table' ||
    target.kind === 'plan-goal' ||
    target.kind === 'evaluation' ||
    target.kind === 'personal-table';

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Compute smart viewport-safe position anchored next to the clicked element
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const boxWidth = Math.min(390, vw - 24);
  const rect = target.anchorRect;
  let topPx = rect ? rect.bottom + 8 : Math.round(vh * 0.22);
  let leftPx = rect ? rect.left : Math.round((vw - boxWidth) / 2);

  if (topPx + 310 > vh - 16) {
    topPx = rect ? Math.max(16, rect.top - 310) : Math.max(16, vh - 330);
  }
  if (leftPx + boxWidth > vw - 12) {
    leftPx = vw - boxWidth - 12;
  }
  if (leftPx < 12) leftPx = 12;

  const buildNextStyle = (): BlockStyleOverride => ({
    ...currentStyle,
    fontFamily: fontFamily === 'default' ? undefined : fontFamily,
    fontSizePx,
    textColor: textColor || undefined,
    textAlign,
  });

  return (
    <div
      dir="rtl"
      className="no-print fixed z-50 bg-white border-2 border-[#2563EB] rounded-2xl shadow-2xl p-3.5 space-y-2.5 text-xs"
      style={{
        top: `${topPx}px`,
        left: `${leftPx}px`,
        width: `${boxWidth}px`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
        <div className="font-bold text-[#1E3A8A] truncate">
          تعديل مباشر: {target.label}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onOpenFullModal(target)}
            className="px-2 py-1 rounded bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] font-bold text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
            title="فتح نافذة المحرر الكامل للترتيب والحذف والجداول"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>خيارات متقدمة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Text / Image / Signature Input */}
      {(target.kind === 'image' || target.kind === 'signature') && (
        <div className="space-y-1.5 bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
          <label className="min-h-[34px] px-3 bg-white hover:bg-[#EFF6FF] border border-[#93C5FD] text-[#1E3A8A] font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>
              {target.kind === 'signature' ? 'رفع صورة توقيع' : 'رفع / تغيير الصورة'}
            </span>
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
          {imageDataUrl && (
            <div className="flex items-center gap-2">
              <img
                src={imageDataUrl}
                alt="معاينة"
                className="h-12 w-auto rounded border border-[#CBD5E1] bg-white object-contain"
              />
              <button
                type="button"
                onClick={() => setImageDataUrl('')}
                className="text-[11px] font-bold text-[#DC2626] hover:underline cursor-pointer"
              >
                إزالة الصورة
              </button>
            </div>
          )}
        </div>
      )}

      {!isComplexStructured && target.kind !== 'image' && (
        <textarea
          rows={target.kind === 'heading' || target.kind === 'title-prefix' || target.kind === 'date' ? 2 : 3}
          value={textVal}
          onChange={(e) => setTextVal(e.target.value)}
          className={`w-full p-2.5 bg-[#F8FAFC] focus:bg-white border border-[#CBD5E1] focus:border-[#2563EB] outline-none text-[#0F172A] ${buttonRadiusClass}`}
          placeholder="اكتب النص المعدل هنا..."
        />
      )}

      {isComplexStructured && (
        <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A]">
          لتحرير صفوف وأعمدة الجدول أو حقول البيانات المركبة بالتفصيل اضغط «خيارات متقدمة» أو نسق الخط والألوان مباشرة من الأدوات بالأسفل.
        </div>
      )}

      {/* Quick Style Row: Font, Size, Align, Color */}
      <div className="space-y-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value as BlockFontFamily)}
            className="min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white text-[11px] font-semibold"
          >
            <option value="default">الخط الافتراضي</option>
            <option value="amiri">Amiri رسمي</option>
            <option value="sans">IBM Sans حديث</option>
            <option value="tahoma">Tahoma واضح</option>
          </select>

          <div className="flex items-center gap-1 bg-[#F8FAFC] px-2 py-1 rounded border border-[#CBD5E1]">
            <span className="text-[10.5px] text-[#64748B]">حجم:</span>
            <input
              type="number"
              min={9}
              max={32}
              value={fontSizePx}
              onChange={(e) => setFontSizePx(Number(e.target.value) || 12)}
              className="w-11 text-center font-bold bg-white border border-[#CBD5E1] rounded"
            />
          </div>

          <div className="flex items-center border border-[#CBD5E1] rounded overflow-hidden">
            {(
              [
                ['right', <AlignRight key="r" className="w-3.5 h-3.5" />],
                ['center', <AlignCenter key="c" className="w-3.5 h-3.5" />],
                ['left', <AlignLeft key="l" className="w-3.5 h-3.5" />],
              ] as Array<[BlockTextAlign, React.ReactNode]>
            ).map(([al, icon]) => (
              <button
                key={al}
                type="button"
                onClick={() => setTextAlign(al)}
                className="p-1.5 cursor-pointer"
                style={{
                  backgroundColor: textAlign === al ? '#2563EB' : '#FFFFFF',
                  color: textAlign === al ? '#FFFFFF' : '#475569',
                }}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {QUICK_COLORS.map((clr) => (
              <button
                key={clr}
                type="button"
                onClick={() => setTextColor(clr)}
                className="w-5 h-5 rounded-full border-2 cursor-pointer"
                style={{
                  backgroundColor: clr,
                  borderColor: textColor === clr ? '#2563EB' : '#FFFFFF',
                }}
              />
            ))}
            <input
              type="color"
              value={textColor || '#0F172A'}
              onChange={(e) => setTextColor(e.target.value)}
              className="w-6 h-5 p-0 border-0 rounded cursor-pointer"
              title="لون مخصص"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className={`min-h-[32px] px-2.5 border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] font-bold cursor-pointer ${buttonRadiusClass}`}
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveInline({
                  target,
                  textValue: textVal,
                  styleOverride: buildNextStyle(),
                  imageDataUrl: imageDataUrl || undefined,
                })
              }
              className={`min-h-[32px] px-3 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>حفظ التعديل</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
