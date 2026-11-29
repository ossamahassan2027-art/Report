import React, { useEffect, useRef, useState } from 'react';
import { Award, ImagePlus, Lock } from 'lucide-react';
import {
  CertCanvasElement,
  CertificateTemplateDef,
  CertRecipientRow,
  CertSelectionTarget,
  CoreBlockStyleOverride,
  CoreElementKey,
} from '../types/certificates';
import { getFontCssFamily } from '../utils/cvSmartSuite';
import { generateOfflineQrSvgDataUrl } from '../utils/qrOfflineGenerator';

interface OfficialCertificateCanvasProps {
  template: CertificateTemplateDef;
  recipient: CertRecipientRow;
  elements: CertCanvasElement[];
  selectedElementId: string | null;
  selectedTarget?: CertSelectionTarget | null;
  interactive?: boolean;
  showQrOnCard?: boolean;
  customSignatureImageUrl?: string;
  customStampImageUrl?: string;
  importedRightLogoUrl?: string;
  importedLeftLogoUrl?: string;
  coreBlocksOverride?: Partial<Record<CoreElementKey, CoreBlockStyleOverride>>;
  onSelectElement?: (id: string | null) => void;
  onSelectTarget?: (target: CertSelectionTarget | null) => void;
  onUpdateElement?: (id: string, patch: Partial<CertCanvasElement>) => void;
  onUpdateCoreBlock?: (
    key: CoreElementKey,
    patch: Partial<CoreBlockStyleOverride>
  ) => void;
  onOpenCoreModal?: (key: CoreElementKey) => void;
  onOpenFreeModal?: (el: CertCanvasElement) => void;
  onDragCommitted?: (label: string) => void;
  onDeleteElement?: (id: string) => void;
  onDuplicateElement?: (id: string) => void;
  onReorderZIndex?: (id: string, delta: 1 | -1) => void;
  cardRef?: (el: HTMLDivElement | null) => void;
}

export const OfficialCertificateCanvas: React.FC<OfficialCertificateCanvasProps> = ({
  template,
  recipient,
  elements,
  selectedElementId,
  selectedTarget,
  interactive = false,
  showQrOnCard = true,
  customSignatureImageUrl,
  customStampImageUrl,
  importedRightLogoUrl,
  importedLeftLogoUrl,
  coreBlocksOverride,
  onSelectElement,
  onSelectTarget,
  onUpdateElement,
  onUpdateCoreBlock,
  onOpenCoreModal,
  onOpenFreeModal,
  onDragCommitted,
  cardRef,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [dragState, setDragState] = useState<{
    source: 'core' | 'free';
    keyOrId: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    hasMoved: boolean;
    label: string;
  } | null>(null);

  // Snap guides & ruler readout while actively dragging
  const [activeGuide, setActiveGuide] = useState<{
    snapVerticalCenter: boolean;
    snapHorizontalCenter: boolean;
    xCm: string;
    yCm: string;
    xPct: number;
    yPct: number;
  } | null>(null);

  const style = template.style;
  const isOfficialBeheira = style.variant === 'official-beheira-statement';

  // Merged core block overrides: template defaults <- runtime coreBlocksOverride <- per-card recipient override
  const getCoreOverride = (key: CoreElementKey): CoreBlockStyleOverride => {
    const tplOv = template.coreBlocks?.[key] || {};
    const runtimeOv = coreBlocksOverride?.[key] || {};
    const cardOv = recipient.perCardCoreBlocksOverride?.[key] || {};
    return { ...tplOv, ...runtimeOv, ...cardOv };
  };

  const titleText =
    getCoreOverride('header-title').textOverride ||
    recipient.perCardTitleOverride ||
    template.headerTitle;
  const introText =
    getCoreOverride('intro-line').textOverride ||
    recipient.perCardIntroOverride ||
    template.introLine;

  // Dynamic font-size auto-shrink to prevent long names/jobs from overflowing
  const cleanName = recipient.fullName?.trim() || '[ الاسم الكامل ]';
  const defaultNameFontSize = Math.max(
    18,
    Math.round(30 - Math.max(0, cleanName.length - 20) * 0.48)
  );
  const defaultRoleFontSize = Math.max(
    15,
    Math.round(21 - Math.max(0, (recipient.roleOrCourse || '').length - 28) * 0.25)
  );

  // Neighbor X/Y targets from free elements for magnetic snapping
  const neighborPoints = elements.map((el) => ({ x: el.xPercent, y: el.yPercent }));

  useEffect(() => {
    if (!dragState || !interactive) return;

    const handlePointerMove = (e: PointerEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const distPx = Math.hypot(
        e.clientX - dragState.startClientX,
        e.clientY - dragState.startClientY
      );
      if (distPx < 4 && !dragState.hasMoved) return;

      const dxPercent = ((e.clientX - dragState.startClientX) / rect.width) * 100;
      const dyPercent = ((e.clientY - dragState.startClientY) / rect.height) * 100;

      if (!dragState.hasMoved) {
        setDragState((prev) => (prev ? { ...prev, hasMoved: true } : null));
      }

      if (dragState.source === 'free' && onUpdateElement) {
        if (dragState.mode === 'move') {
          let nextX = Math.max(2, Math.min(96, dragState.origX + dxPercent));
          let nextY = Math.max(2, Math.min(96, dragState.origY + dyPercent));

          let snapV = false;
          let snapH = false;

          if (Math.abs(nextX - 50) <= 1.4) {
            nextX = 50;
            snapV = true;
          } else {
            for (const np of neighborPoints) {
              if (Math.abs(nextX - np.x) <= 1.2) {
                nextX = np.x;
                snapV = true;
                break;
              }
            }
          }

          if (Math.abs(nextY - 50) <= 1.4) {
            nextY = 50;
            snapH = true;
          } else {
            for (const np of neighborPoints) {
              if (Math.abs(nextY - np.y) <= 1.2) {
                nextY = np.y;
                snapH = true;
                break;
              }
            }
          }

          setActiveGuide({
            snapVerticalCenter: snapV,
            snapHorizontalCenter: snapH,
            xPct: Math.round(nextX),
            yPct: Math.round(nextY),
            xCm: ((nextX / 100) * 29.7).toFixed(1),
            yCm: ((nextY / 100) * 21.0).toFixed(1),
          });

          onUpdateElement(dragState.keyOrId, {
            xPercent: Number(nextX.toFixed(2)),
            yPercent: Number(nextY.toFixed(2)),
          });
        } else {
          const nextW = Math.max(8, Math.min(90, dragState.origW + Math.abs(dxPercent)));
          onUpdateElement(dragState.keyOrId, {
            widthPercent: Number(nextW.toFixed(2)),
          });
        }
      } else if (dragState.source === 'core' && onUpdateCoreBlock) {
        let nextDx = Math.max(-45, Math.min(45, dragState.origX + dxPercent));
        let nextDy = Math.max(-45, Math.min(45, dragState.origY + dyPercent));
        let snapV = false;
        let snapH = false;

        if (Math.abs(nextDx) <= 1.4) {
          nextDx = 0;
          snapV = true;
        }
        if (Math.abs(nextDy) <= 1.4) {
          nextDy = 0;
          snapH = true;
        }

        const absX = Math.max(0, Math.min(100, 50 + nextDx));
        const absY = Math.max(0, Math.min(100, 50 + nextDy));
        setActiveGuide({
          snapVerticalCenter: snapV,
          snapHorizontalCenter: snapH,
          xPct: Math.round(absX),
          yPct: Math.round(absY),
          xCm: ((absX / 100) * 29.7).toFixed(1),
          yCm: ((absY / 100) * 21.0).toFixed(1),
        });

        onUpdateCoreBlock(dragState.keyOrId as CoreElementKey, {
          dxPercent: Number(nextDx.toFixed(2)),
          dyPercent: Number(nextDy.toFixed(2)),
        });
      }
    };

    const handlePointerUp = () => {
      if (dragState.hasMoved) {
        onDragCommitted?.(dragState.label);
      } else {
        // Pure tap / click (< 4px move) -> select + immediately open Modal Editor
        if (dragState.source === 'core') {
          const key = dragState.keyOrId as CoreElementKey;
          onSelectTarget?.({ source: 'core', key });
          onSelectElement?.(null);
          onOpenCoreModal?.(key);
        } else {
          const found = elements.find((el) => el.id === dragState.keyOrId);
          onSelectElement?.(dragState.keyOrId);
          onSelectTarget?.({ source: 'free', id: dragState.keyOrId });
          if (found) onOpenFreeModal?.(found);
        }
      }
      setDragState(null);
      setActiveGuide(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [
    dragState,
    interactive,
    elements,
    neighborPoints,
    onDragCommitted,
    onOpenCoreModal,
    onOpenFreeModal,
    onSelectElement,
    onSelectTarget,
    onUpdateCoreBlock,
    onUpdateElement,
  ]);

  const qrSvgDataUrl = showQrOnCard
    ? generateOfflineQrSvgDataUrl(
        `CERT:${recipient.serial}|NAME:${cleanName}|ROLE:${recipient.roleOrCourse}|DATE:${recipient.dateStr}`
      )
    : '';

  const sortedElements = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  const renderElementDynamicText = (el: CertCanvasElement): string => {
    if (el.kind === 'name') {
      return el.text.includes('[الاسم]')
        ? el.text.replace('[الاسم]', cleanName)
        : el.text || cleanName;
    }
    if (el.kind === 'date') {
      return el.text.includes('[التاريخ]')
        ? el.text.replace('[التاريخ]', recipient.dateStr)
        : el.text || recipient.dateStr;
    }
    if (el.kind === 'serial') {
      return el.text.includes('[التسلسلي]')
        ? el.text.replace('[التسلسلي]', recipient.serial)
        : el.text || recipient.serial;
    }
    return el.text;
  };

  // Helper to attach unified Touch + Mouse Drag & Tap-to-Modal handlers on any Core Block
  const getCoreBlockProps = (key: CoreElementKey, label: string) => {
    const ov = getCoreOverride(key);
    if (ov.hidden) {
      return { style: { display: 'none' } as React.CSSProperties };
    }
    const isSel =
      interactive && selectedTarget?.source === 'core' && selectedTarget.key === key;
    const dxPx = ((ov.dxPercent || 0) / 100) * 1123;
    const dyPx = ((ov.dyPercent || 0) / 100) * 794;
    const scale = ov.scale ?? 1;
    const rot = ov.rotationDeg ?? 0;

    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (!interactive) return;
        e.stopPropagation();
        if (ov.locked) {
          // Still allow tapping locked elements to open modal to unlock
          setDragState({
            source: 'core',
            keyOrId: key,
            mode: 'move',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origX: ov.dxPercent || 0,
            origY: ov.dyPercent || 0,
            origW: 80,
            hasMoved: false,
            label,
          });
          return;
        }
        setDragState({
          source: 'core',
          keyOrId: key,
          mode: 'move',
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: ov.dxPercent || 0,
          origY: ov.dyPercent || 0,
          origW: 80,
          hasMoved: false,
          label,
        });
      },
      style: {
        position: 'relative' as const,
        transform: `translate(${dxPx}px, ${dyPx}px) scale(${scale}) rotate(${rot}deg)`,
        zIndex: ov.zIndex ?? (isSel ? 30 : 5),
        opacity: ov.opacity ?? 1,
        touchAction: 'none' as const,
        cursor: interactive ? (ov.locked ? 'pointer' : 'grab') : 'default',
        outline: isSel ? '2px dashed #2563EB' : undefined,
        outlineOffset: isSel ? '4px' : undefined,
        borderRadius: isSel ? '6px' : undefined,
        transition: dragState ? 'none' : 'outline 0.15s ease',
      },
      title: interactive
        ? `${label} — اضغط ضغطة واحدة للتعديل أو اسحب لتحريك المكان`
        : undefined,
    };
  };

  const rightLogoOv = getCoreOverride('right-logo');
  const leftLogoOv = getCoreOverride('left-logo');
  const resolvedRightLogo =
    rightLogoOv.imageDataUrl || importedRightLogoUrl || template.rightLogoDataUrl || '';
  const resolvedLeftLogo =
    leftLogoOv.imageDataUrl || importedLeftLogoUrl || template.leftLogoDataUrl || '';

  const headerOv = getCoreOverride('header-title');
  const starsOv = getCoreOverride('stars');
  const introOv = getCoreOverride('intro-line');
  const nameOv = getCoreOverride('recipient-name');
  const bodyBeforeOv = getCoreOverride('body-before');
  const roleOv = getCoreOverride('recipient-role');
  const bodyAfterOv = getCoreOverride('body-after');
  const closingOv = getCoreOverride('closing-line');
  const signerOv = getCoreOverride('signer');
  const stampOv = getCoreOverride('stamp');
  const serialOv = getCoreOverride('serial');
  const qrOv = getCoreOverride('qr');

  const resolvedStampUrl = stampOv.imageDataUrl || customStampImageUrl || '';
  const resolvedSignatureUrl = customSignatureImageUrl || '';

  return (
    <div
      ref={(node) => {
        containerRef.current = node;
        if (cardRef) cardRef(node);
      }}
      dir="rtl"
      onClick={() => {
        if (interactive) {
          onSelectElement?.(null);
          onSelectTarget?.(null);
          setEditingId(null);
        }
      }}
      className="relative select-none overflow-hidden shadow-md"
      style={{
        width: '1123px',
        height: '794px',
        boxSizing: 'border-box',
        backgroundColor: template.backgroundColor || '#FFFFFF',
        fontFamily: "'Cairo', 'Amiri', Arial, sans-serif",
      }}
    >
      {/* Template Background Image */}
      {(() => {
        const hasExactPhotoFrame =
          isOfficialBeheira &&
          template.backgroundImageDataUrl === '/assets/beheira-frame-exact.png';
        const showRightLogoOverlay =
          !hasExactPhotoFrame ||
          (resolvedRightLogo &&
            resolvedRightLogo !== '/assets/beheira-right-logo.png');
        const showLeftLogoOverlay =
          !hasExactPhotoFrame ||
          (resolvedLeftLogo &&
            resolvedLeftLogo !== '/assets/beheira-left-logo.png');

        return (
          <>
            {template.backgroundImageDataUrl && (
              <img
                src={template.backgroundImageDataUrl}
                alt={template.name}
                className={`absolute inset-0 w-full h-full pointer-events-none ${
                  hasExactPhotoFrame ? 'object-fill opacity-100' : 'object-cover opacity-25'
                }`}
              />
            )}

            {/* Smart Alignment Snap Lines + Live Coordinate Ruler */}
            {interactive && activeGuide && (
              <div className="no-print pointer-events-none fixed-overlay absolute inset-0 z-[80]">
                {activeGuide.snapVerticalCenter && (
                  <div
                    className="absolute top-0 bottom-0 w-[1.5px] bg-[#2563EB]"
                    style={{ left: '50%' }}
                  />
                )}
                {activeGuide.snapHorizontalCenter && (
                  <div
                    className="absolute left-0 right-0 h-[1.5px] bg-[#2563EB]"
                    style={{ top: '50%' }}
                  />
                )}
                <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#0F172A]/90 text-white text-[11px] font-bold shadow-lg flex items-center gap-2">
                  <span>📏 X: {activeGuide.xPct}% ({activeGuide.xCm} سم)</span>
                  <span>|</span>
                  <span>Y: {activeGuide.yPct}% ({activeGuide.yCm} سم)</span>
                  {(activeGuide.snapVerticalCenter || activeGuide.snapHorizontalCenter) && (
                    <span className="text-[#38BDF8]">✓ محاذاة متوازنة</span>
                  )}
                </div>
              </div>
            )}

            {/* Outer Thin Frame (non-photo templates) */}
            {!hasExactPhotoFrame && (
              <div
                className="absolute inset-[10px] pointer-events-none"
                style={{
                  border: `2px solid ${style.outerBorderColor}`,
                }}
              />
            )}

            {/* 4 Colorful Geometric Corner Triangle Clusters (non-photo templates) */}
            {!hasExactPhotoFrame && style.showCornerTriangles && (
              <>
                <svg
                  width="150"
                  height="150"
                  viewBox="0 0 150 150"
                  className="absolute top-[12px] right-[12px] pointer-events-none"
                >
                  <polygon points="150,0 150,140 10,0" fill={style.innerBorderColor} />
                  <polygon points="150,0 150,105 45,0" fill={style.accentColor} />
                  <polygon points="150,0 150,70 80,0" fill={style.secondaryAccent} />
                  <polygon points="150,0 150,38 112,0" fill="#38BDF8" />
                </svg>
                <svg
                  width="150"
                  height="150"
                  viewBox="0 0 150 150"
                  className="absolute top-[12px] left-[12px] pointer-events-none"
                >
                  <polygon points="0,0 140,0 0,140" fill={style.innerBorderColor} />
                  <polygon points="0,0 105,0 0,105" fill={style.accentColor} />
                  <polygon points="0,0 70,0 0,70" fill={style.secondaryAccent} />
                  <polygon points="0,0 38,0 0,38" fill="#38BDF8" />
                </svg>
                <svg
                  width="150"
                  height="150"
                  viewBox="0 0 150 150"
                  className="absolute bottom-[12px] right-[12px] pointer-events-none"
                >
                  <polygon points="150,150 150,10 10,150" fill={style.innerBorderColor} />
                  <polygon points="150,150 150,45 45,150" fill={style.accentColor} />
                  <polygon points="150,150 150,80 80,150" fill={style.secondaryAccent} />
                  <polygon points="150,150 150,112 112,150" fill="#38BDF8" />
                </svg>
                <svg
                  width="150"
                  height="150"
                  viewBox="0 0 150 150"
                  className="absolute bottom-[12px] left-[12px] pointer-events-none"
                >
                  <polygon points="0,150 140,150 0,10" fill={style.innerBorderColor} />
                  <polygon points="0,150 105,150 0,45" fill={style.accentColor} />
                  <polygon points="0,150 70,150 0,80" fill={style.secondaryAccent} />
                  <polygon points="0,150 38,150 0,112" fill="#38BDF8" />
                </svg>
              </>
            )}

            {/* Inner Rounded Frame / Content Box */}
            <div
              className="absolute inset-[28px] flex flex-col justify-between px-12 py-8"
              style={
                hasExactPhotoFrame
                  ? {
                      backgroundColor: 'transparent',
                      paddingTop: '48px',
                      paddingBottom: '44px',
                      paddingLeft: '72px',
                      paddingRight: '72px',
                    }
                  : {
                      backgroundColor: template.backgroundColor || '#FFFFFF',
                      border: `4px solid ${style.innerBorderColor}`,
                      borderRadius: `${style.roundedInnerPx}px`,
                      boxShadow: `inset 0 0 0 2px ${style.accentColor}30`,
                    }
              }
            >
              {/* Header Row: Right Logo + Title + Left Logo */}
              <header className="flex items-start justify-between gap-6">
                {/* Right Entity Block */}
                <div
                  {...getCoreBlockProps('right-logo', 'الشعار الأيمن')}
                  className="w-[215px] h-[145px] flex flex-col items-center text-center shrink-0 hover:bg-[#EFF6FF]/40 p-1 rounded-xl"
                >
                  {rightLogoOv.locked && interactive && (
                    <span className="no-print absolute -top-2 -right-2 bg-[#F59E0B] text-white rounded-full p-0.5 shadow">
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                  {showRightLogoOverlay && (
                    <>
                      {resolvedRightLogo ? (
                        <img
                          src={resolvedRightLogo}
                          alt={template.rightEntityTitle}
                          className="w-[92px] h-[92px] object-contain pointer-events-none bg-white rounded-full"
                          style={{
                            border: rightLogoOv.frameBorder
                              ? `2px solid ${rightLogoOv.frameColor || style.innerBorderColor}`
                              : undefined,
                          }}
                        />
                      ) : (
                        <div className="w-[96px] h-[92px] flex flex-col items-center justify-center p-1.5 text-center opacity-0 hover:opacity-100 transition-opacity border border-dashed border-transparent hover:border-[#93C5FD] rounded-xl">
                          {interactive && (
                            <>
                              <ImagePlus className="w-5 h-5 mb-0.5 text-[#1E3A8A] opacity-75" />
                              <span className="text-[8.5px] font-bold leading-tight text-[#1E3A8A]">
                                مكان الشعار الأيمن (فارغ)
                              </span>
                            </>
                          )}
                        </div>
                      )}
                      {resolvedRightLogo && (
                        <>
                          <div
                            className="mt-1 text-[12px] font-extrabold leading-tight"
                            style={{ color: rightLogoOv.color || style.titleColor }}
                          >
                            {rightLogoOv.textOverride || template.rightEntityTitle}
                          </div>
                          {template.rightEntitySub && (
                            <div className="text-[11px] font-bold text-[#B71C1C]">
                              {template.rightEntitySub}
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>

                {/* Center Main Title + Stars */}
                <div className="flex-1 flex flex-col items-center justify-center text-center pt-3">
                  {template.kind === 'certificate' && (
                    <div
                      className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-[11px] font-bold mb-1.5"
                      style={{
                        backgroundColor: `${style.accentColor}1A`,
                        color: style.titleColor,
                        border: `1px solid ${style.accentColor}66`,
                      }}
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>وثيقة تكريم وتميّز رسمية</span>
                    </div>
                  )}

                  <div
                    {...getCoreBlockProps('header-title', 'العنوان الرئيسي')}
                    className="hover:bg-[#EFF6FF]/40 px-4 py-0.5 rounded-xl"
                  >
                    <h1
                      className="m-0 tracking-wide leading-tight"
                      style={{
                        fontSize: `${headerOv.fontSizePx ?? (isOfficialBeheira ? 46 : 38)}px`,
                        color: headerOv.color || style.titleColor,
                        fontFamily: headerOv.fontId
                          ? getFontCssFamily(headerOv.fontId)
                          : "'Cairo', 'Amiri', sans-serif",
                        fontWeight: headerOv.bold === false ? 500 : 900,
                        fontStyle: headerOv.italic ? 'italic' : 'normal',
                        textDecoration: headerOv.underline ? 'underline' : 'none',
                        textAlign: headerOv.align || 'center',
                      }}
                    >
                      {titleText}
                    </h1>
                  </div>

                  {template.subtitle && (
                    <p className="mt-1 text-[13px] font-bold text-[#475569] m-0">
                      {template.subtitle}
                    </p>
                  )}

                  {style.showStarsRow && style.starsCount > 0 && (
                    <div
                      {...getCoreBlockProps('stars', 'شريط النجوم')}
                      className="mt-1.5 flex items-center justify-center gap-1.5 leading-none px-3 py-0.5 rounded-lg hover:bg-[#FFFBEB]"
                      style={{
                        ...getCoreBlockProps('stars', 'شريط النجوم').style,
                        color: starsOv.color || (isOfficialBeheira ? '#1E293B' : '#F59E0B'),
                        fontSize: starsOv.fontSizePx
                          ? `${starsOv.fontSizePx}px`
                          : isOfficialBeheira
                            ? '20px'
                            : '22px',
                      }}
                    >
                      {Array.from({ length: style.starsCount }).map((_, idx) => (
                        <span key={idx}>★</span>
                      ))}
                    </div>
                  )}

                  {!hasExactPhotoFrame && (
                    <div
                      className="w-48 h-[3px] rounded-full mt-2"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${style.accentColor}, transparent)`,
                      }}
                    />
                  )}
                </div>

                {/* Left Entity Block */}
                <div
                  {...getCoreBlockProps('left-logo', 'الشعار الأيسر')}
                  className="w-[215px] h-[145px] flex flex-col items-center text-center shrink-0 hover:bg-[#EFF6FF]/40 p-1 rounded-xl"
                >
                  {leftLogoOv.locked && interactive && (
                    <span className="no-print absolute -top-2 -left-2 bg-[#F59E0B] text-white rounded-full p-0.5 shadow">
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                  {showLeftLogoOverlay && (
                    <>
                      {resolvedLeftLogo ? (
                        <img
                          src={resolvedLeftLogo}
                          alt={template.leftEntityTitle}
                          className="w-[92px] h-[92px] object-contain pointer-events-none bg-white rounded-full"
                          style={{
                            border: leftLogoOv.frameBorder
                              ? `2px solid ${leftLogoOv.frameColor || style.innerBorderColor}`
                              : undefined,
                          }}
                        />
                      ) : (
                        <div className="w-[96px] h-[92px] flex flex-col items-center justify-center p-1.5 text-center opacity-0 hover:opacity-100 transition-opacity border border-dashed border-transparent hover:border-[#93C5FD] rounded-xl">
                          {interactive && (
                            <>
                              <ImagePlus className="w-5 h-5 mb-0.5 text-[#1E3A8A] opacity-75" />
                              <span className="text-[8.5px] font-bold leading-tight text-[#1E3A8A]">
                                مكان الشعار الأيسر (فارغ)
                              </span>
                            </>
                          )}
                        </div>
                      )}
                      {resolvedLeftLogo && (
                        <>
                          <div
                            className="mt-1 text-[12px] font-extrabold leading-tight"
                            style={{ color: leftLogoOv.color || style.titleColor }}
                          >
                            {leftLogoOv.textOverride || template.leftEntityTitle}
                          </div>
                          {template.leftEntitySub && (
                            <div className="text-[11px] font-bold text-[#0288D1]">
                              {template.leftEntitySub}
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </header>

              {/* Center Formal Body */}
              <main className="flex-1 flex flex-col items-center justify-center text-center px-6 space-y-2.5 -mt-2">
                {/* Intro Line */}
                <div
                  {...getCoreBlockProps('intro-line', 'الجملة الافتتاحية')}
                  className="px-3 py-0.5 rounded-lg hover:bg-[#EFF6FF]/40"
                >
                  <p
                    className="m-0"
                    style={{
                      fontSize: `${introOv.fontSizePx ?? (isOfficialBeheira ? 21 : 20)}px`,
                      color: introOv.color || style.bodyTextColor,
                      fontFamily: introOv.fontId ? getFontCssFamily(introOv.fontId) : undefined,
                      fontWeight: introOv.bold === false ? 400 : 700,
                      fontStyle: introOv.italic ? 'italic' : 'normal',
                      textDecoration: introOv.underline ? 'underline' : 'none',
                      textAlign: introOv.align || 'center',
                    }}
                  >
                    {introText}
                  </p>
                </div>

                {/* Recipient Full Name (Bold Black, Dynamic Auto-Shrink) */}
                <div
                  {...getCoreBlockProps('recipient-name', 'اسم الشخص')}
                  className="py-1 px-6 max-w-full rounded-lg hover:bg-[#EFF6FF]/40"
                >
                  <div
                    className="leading-tight break-words"
                    style={{
                      fontSize: `${nameOv.fontSizePx ?? defaultNameFontSize}px`,
                      color: nameOv.color || '#000000',
                      fontFamily: nameOv.fontId
                        ? getFontCssFamily(nameOv.fontId)
                        : "'Cairo', 'Amiri', sans-serif",
                      fontWeight: nameOv.bold === false ? 500 : 900,
                      fontStyle: nameOv.italic ? 'italic' : 'normal',
                      textDecoration: nameOv.underline ? 'underline' : 'none',
                      textAlign: nameOv.align || 'center',
                    }}
                  >
                    {nameOv.textOverride
                      ? nameOv.textOverride
                      : recipient.titlePrefix && recipient.titlePrefix.trim()
                        ? `${recipient.titlePrefix.trim()} ${cleanName}`
                        : cleanName}
                  </div>
                  {!hasExactPhotoFrame && (
                    <div
                      className="mx-auto mt-1 h-[2px] w-72"
                      style={{ backgroundColor: `${style.innerBorderColor}55` }}
                    />
                  )}
                </div>

                {/* Body Before Name / Center Affiliation + Branch */}
                <div className="space-y-2 max-w-[860px]">
                  <div
                    {...getCoreBlockProps('body-before', 'جهة العمل والفرع')}
                    className="px-3 py-0.5 rounded-lg hover:bg-[#EFF6FF]/40"
                  >
                    <p
                      className="m-0 leading-relaxed whitespace-pre-line"
                      style={{
                        fontSize: `${bodyBeforeOv.fontSizePx ?? 19}px`,
                        color: bodyBeforeOv.color || style.bodyTextColor,
                        fontFamily: bodyBeforeOv.fontId
                          ? getFontCssFamily(bodyBeforeOv.fontId)
                          : undefined,
                        fontWeight: bodyBeforeOv.bold === false ? 400 : 700,
                        fontStyle: bodyBeforeOv.italic ? 'italic' : 'normal',
                        textDecoration: bodyBeforeOv.underline ? 'underline' : 'none',
                        textAlign: bodyBeforeOv.align || 'center',
                      }}
                    >
                      {bodyBeforeOv.textOverride
                        ? bodyBeforeOv.textOverride
                        : template.kind === 'statement' && recipient.branch
                          ? `${template.bodyParagraphBeforeName}\nالتابع لمركز شباب ${recipient.branch}`
                          : template.bodyParagraphBeforeName}
                    </p>
                  </div>

                  {/* Role */}
                  <div
                    {...getCoreBlockProps('recipient-role', 'الوظيفة والتاريخ')}
                    className="px-3 py-0.5 rounded-lg hover:bg-[#EFF6FF]/40"
                  >
                    <p
                      className="m-0 leading-snug"
                      style={{
                        fontSize: `${roleOv.fontSizePx ?? defaultRoleFontSize}px`,
                        color: roleOv.color || '#000000',
                        fontFamily: roleOv.fontId ? getFontCssFamily(roleOv.fontId) : undefined,
                        fontWeight: roleOv.bold === false ? 500 : 800,
                        fontStyle: roleOv.italic ? 'italic' : 'normal',
                        textDecoration: roleOv.underline ? 'underline' : 'none',
                        textAlign: roleOv.align || 'center',
                      }}
                    >
                      {roleOv.textOverride
                        ? roleOv.textOverride
                        : template.kind === 'statement'
                          ? `بوظيفة: ${recipient.roleOrCourse || 'أخصائي تأهيل'}`
                          : `${recipient.roleOrCourse || 'برنامج التأهيل المتخصص'}  (بتقدير: ${
                              recipient.grade || 'امتياز'
                            })  —  بتاريخ: ${recipient.dateStr || '—'}`}
                    </p>
                  </div>
                </div>

                {/* Multi-line Collaboration Framework */}
                <div
                  {...getCoreBlockProps('body-after', 'الفقرة الختامية والتعاون')}
                  className="px-3 py-0.5 rounded-lg hover:bg-[#EFF6FF]/40 max-w-[850px]"
                >
                  <div
                    className="leading-[1.6] whitespace-pre-line"
                    style={{
                      fontSize: `${bodyAfterOv.fontSizePx ?? 17}px`,
                      color: bodyAfterOv.color || style.bodyTextColor,
                      fontFamily: bodyAfterOv.fontId
                        ? getFontCssFamily(bodyAfterOv.fontId)
                        : undefined,
                      fontWeight: bodyAfterOv.bold === false ? 400 : 700,
                      fontStyle: bodyAfterOv.italic ? 'italic' : 'normal',
                      textDecoration: bodyAfterOv.underline ? 'underline' : 'none',
                      textAlign: bodyAfterOv.align || 'center',
                    }}
                  >
                    {bodyAfterOv.textOverride || template.bodyParagraphAfterRole}
                  </div>
                </div>

                {/* Start Date Row right under Collaboration Framework (for Statements) */}
                {template.kind === 'statement' && (
                  <div
                    className="px-3 py-0.5 text-[19px] font-extrabold text-black"
                    style={{ fontFamily: "'Cairo', 'Amiri', sans-serif" }}
                  >
                    <span>تاريخ بداية العمل: </span>
                    <span className="font-black px-2">{recipient.dateStr || '—'}</span>
                    {!(recipient.dateStr || '').includes('حتى') && (
                      <span className="px-2">حتى تاريخه</span>
                    )}
                  </div>
                )}

                {/* Closing Line */}
                <div
                  {...getCoreBlockProps('closing-line', 'عبارة الختام')}
                  className="px-3 py-0.5 rounded-lg hover:bg-[#EFF6FF]/40"
                >
                  <p
                    className="pt-0.5 m-0"
                    style={{
                      fontSize: `${closingOv.fontSizePx ?? 18}px`,
                      color: closingOv.color || style.bodyTextColor,
                      fontFamily: closingOv.fontId
                        ? getFontCssFamily(closingOv.fontId)
                        : undefined,
                      fontWeight: closingOv.bold === false ? 400 : 800,
                      fontStyle: closingOv.italic ? 'italic' : 'normal',
                      textDecoration: closingOv.underline ? 'underline' : 'none',
                      textAlign: closingOv.align || 'center',
                    }}
                  >
                    {closingOv.textOverride || template.closingLine}
                    {template.kind === 'certificate' && recipient.dateStr && !closingOv.textOverride
                      ? ` ${recipient.dateStr}`
                      : ''}
                  </p>
                </div>
              </main>

              {/* Bottom Row: Right Serial + QR (hidden on Beheira unless enabled), Center Optional Stamp, Left Signer */}
              <footer className="flex items-end justify-between gap-6 pt-1">
                {/* Bottom Right: Serial + Offline QR */}
                <div className="flex items-center gap-3 min-w-[230px]">
                  {showQrOnCard && qrSvgDataUrl && (
                    <div
                      {...getCoreBlockProps('qr', 'رمز QR للتحقق')}
                      className="rounded hover:bg-[#EFF6FF]/40"
                    >
                      <img
                        src={qrSvgDataUrl}
                        alt="QR"
                        className="w-[62px] h-[62px] border border-[#CBD5E1] rounded p-0.5 bg-white pointer-events-none"
                      />
                    </div>
                  )}
                  {(!hasExactPhotoFrame || showQrOnCard) && (
                    <div
                      {...getCoreBlockProps('serial', 'الرقم التسلسلي')}
                      className="text-right space-y-0.5 p-1 rounded hover:bg-[#EFF6FF]/40"
                    >
                      <div className="text-[10.5px] font-bold text-[#475569]">
                        الرقم التسلسلي الموثق
                      </div>
                      <div
                        dir="ltr"
                        className="font-black tracking-wide"
                        style={{
                          color: serialOv.color || style.titleColor,
                          fontSize: `${serialOv.fontSizePx ?? 12}px`,
                        }}
                      >
                        {serialOv.textOverride || recipient.serial}
                      </div>
                      {recipient.grade && (
                        <div className="text-[10px] font-semibold text-[#64748B]">
                          التقدير / الحالة: {recipient.grade}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Center Official Stamp (only shown when uploaded OR on non-photo templates) */}
                <div
                  {...getCoreBlockProps('stamp', 'الختم الرسمي')}
                  className="flex items-center justify-center p-1 rounded-xl hover:bg-[#EFF6FF]/40"
                >
                  {resolvedStampUrl ? (
                    <img
                      src={resolvedStampUrl}
                      alt="الختم الرسمي"
                      className="w-[88px] h-[88px] object-contain pointer-events-none"
                      style={{ opacity: stampOv.opacity ?? 0.92 }}
                    />
                  ) : !hasExactPhotoFrame ? (
                    <div
                      className="w-[82px] h-[82px] rounded-full border-2 border-dashed flex flex-col items-center justify-center text-center opacity-75"
                      style={{
                        borderColor: stampOv.color || style.innerBorderColor,
                        color: stampOv.color || style.innerBorderColor,
                      }}
                    >
                      <span className="text-[9px] font-black leading-tight">
                        {stampOv.textOverride ||
                          template.rightEntityTitle.split(' ').slice(0, 2).join(' ')}
                      </span>
                      <span className="text-[8px] font-bold mt-0.5">معتمد ومختوم</span>
                    </div>
                  ) : null}
                </div>

                {/* Bottom Left Signer */}
                <div
                  {...getCoreBlockProps('signer', 'التوقيع والموقّع الرسمي')}
                  className="min-w-[260px] text-center space-y-1 p-1.5 rounded-xl hover:bg-[#EFF6FF]/40 pl-8"
                >
                  <div
                    className="font-bold"
                    style={{
                      color: signerOv.color || (hasExactPhotoFrame ? '#334155' : style.titleColor),
                      fontSize: `${Math.max(12, (signerOv.fontSizePx ?? 17) - 1)}px`,
                    }}
                  >
                    {template.signerTitle}
                  </div>
                  {resolvedSignatureUrl && (
                    <img
                      src={resolvedSignatureUrl}
                      alt="توقيع"
                      className="h-[38px] mx-auto object-contain pointer-events-none"
                    />
                  )}
                  <div
                    style={{
                      color: signerOv.color || (hasExactPhotoFrame ? '#0F172A' : style.titleColor),
                      fontSize: `${signerOv.fontSizePx ?? 19}px`,
                      fontFamily: signerOv.fontId
                        ? getFontCssFamily(signerOv.fontId)
                        : undefined,
                      fontWeight: signerOv.bold === false ? 600 : 900,
                    }}
                  >
                    {signerOv.textOverride || template.signerName}
                  </div>
                </div>
              </footer>
            </div>
          </>
        );
      })()}

      {/* Free Canvas Interactive Elements Layer */}
      {sortedElements.map((el) => {
        const isSelected =
          interactive &&
          (selectedElementId === el.id ||
            (selectedTarget?.source === 'free' && selectedTarget.id === el.id));
        const isEditing = interactive && editingId === el.id;
        const resolvedFont = getFontCssFamily(el.fontId);
        const displayText = renderElementDynamicText(el);

        return (
          <div
            key={el.id}
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
            }}
            onDoubleClick={(e) => {
              if (!interactive || el.locked) return;
              e.stopPropagation();
              if (
                el.kind !== 'divider' &&
                el.kind !== 'qr' &&
                el.kind !== 'logo' &&
                el.kind !== 'photo'
              ) {
                setEditingId(el.id);
              }
            }}
            onPointerDown={(e) => {
              if (!interactive || isEditing) return;
              e.stopPropagation();
              setDragState({
                source: 'free',
                keyOrId: el.id,
                mode: 'move',
                startClientX: e.clientX,
                startClientY: e.clientY,
                origX: el.xPercent,
                origY: el.yPercent,
                origW: el.widthPercent,
                hasMoved: false,
                label: el.label,
              });
            }}
            style={{
              position: 'absolute',
              left: `${el.xPercent}%`,
              top: `${el.yPercent}%`,
              width: `${el.widthPercent}%`,
              transform: `translate(-50%, -50%) rotate(${el.rotationDeg}deg)`,
              zIndex: el.zIndex,
              opacity: el.opacity ?? 1,
              touchAction: 'none',
              cursor: interactive
                ? el.locked
                  ? 'pointer'
                  : 'grab'
                : 'default',
              outline: isSelected ? '2px dashed #2563EB' : 'none',
              outlineOffset: '3px',
              backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
              padding: '3px 6px',
              borderRadius: '4px',
            }}
          >
            {el.locked && interactive && (
              <span className="no-print absolute -top-2 -right-2 bg-[#F59E0B] text-white rounded-full p-0.5 shadow">
                <Lock className="w-3 h-3" />
              </span>
            )}

            {el.kind === 'divider' ? (
              <div
                style={{
                  height: '3px',
                  width: '100%',
                  backgroundColor: el.color || '#1E3A8A',
                  borderRadius: '99px',
                }}
              />
            ) : el.kind === 'qr' ? (
              <div className="flex flex-col items-center">
                <img
                  src={generateOfflineQrSvgDataUrl(
                    `${recipient.serial} | ${cleanName} | ${recipient.dateStr}`
                  )}
                  alt="QR"
                  className="w-16 h-16 bg-white p-0.5 border border-[#CBD5E1] pointer-events-none"
                />
              </div>
            ) : (el.kind === 'logo' ||
                el.kind === 'photo' ||
                el.kind === 'stamp' ||
                el.kind === 'signature') &&
              el.imageDataUrl ? (
              <img
                src={el.imageDataUrl}
                alt={el.label}
                className="w-full max-h-[120px] object-contain mx-auto pointer-events-none"
                style={{
                  border: el.frameBorder
                    ? `2px solid ${el.frameColor || '#1A237E'}`
                    : undefined,
                }}
              />
            ) : el.kind === 'stamp' ? (
              <div
                className="mx-auto w-20 h-20 rounded-full border-2 border-dashed flex items-center justify-center text-center font-bold"
                style={{
                  borderColor: el.color || '#B71C1C',
                  color: el.color || '#B71C1C',
                  fontSize: `${Math.max(10, el.fontSizePx - 4)}px`,
                }}
              >
                {displayText || 'ختم رسمي'}
              </div>
            ) : isEditing ? (
              <textarea
                autoFocus
                rows={2}
                value={el.text}
                onChange={(e) => onUpdateElement?.(el.id, { text: e.target.value })}
                onBlur={() => setEditingId(null)}
                onClick={(e) => e.stopPropagation()}
                className="w-full p-1 bg-white border border-[#2563EB] rounded text-center focus:outline-none"
                style={{
                  fontFamily: resolvedFont,
                  fontSize: `${el.fontSizePx}px`,
                  color: el.color,
                  fontWeight: el.bold ? 700 : 400,
                  fontStyle: el.italic ? 'italic' : 'normal',
                  textDecoration: el.underline ? 'underline' : 'none',
                  textAlign: el.align,
                }}
              />
            ) : (
              <div
                className="whitespace-pre-wrap break-words leading-snug"
                style={{
                  fontFamily: resolvedFont,
                  fontSize: `${el.fontSizePx}px`,
                  color: el.color,
                  fontWeight: el.bold ? 700 : 400,
                  fontStyle: el.italic ? 'italic' : 'normal',
                  textDecoration: el.underline ? 'underline' : 'none',
                  textAlign: el.align,
                }}
              >
                {displayText}
              </div>
            )}

            {/* Resize Handle */}
            {isSelected && !el.locked && (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDragState({
                    source: 'free',
                    keyOrId: el.id,
                    mode: 'resize',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: el.xPercent,
                    origY: el.yPercent,
                    origW: el.widthPercent,
                    hasMoved: true,
                    label: el.label,
                  });
                }}
                title="سحب لتغيير الحجم"
                className="no-print absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-[#2563EB] border-2 border-white shadow cursor-nwse-resize"
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
