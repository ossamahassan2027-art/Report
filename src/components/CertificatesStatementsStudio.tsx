import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileCheck2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Globe,
  History,
  ImagePlus,
  LayoutGrid,
  Lock,
  MessageCircle,
  Paperclip,
  PenTool,
  Plus,
  Printer,
  QrCode,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Stamp,
  Star,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  ALL_INITIAL_CERT_TEMPLATES,
  CERTIFICATE_TEMPLATES_LIST,
  DEFAULT_OFFICIAL_BEHEIRA_RECIPIENTS,
  OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE,
  STATEMENT_TEMPLATES_LIST,
} from '../data/certificateTemplates';
import {
  CertBatchRegistryEntry,
  CertCanvasElement,
  CertCanvasElementKind,
  CertificateKind,
  CertificateTemplateDef,
  CertRecipientRow,
  CertSelectionTarget,
  CertWorkflowStep,
  CORE_ELEMENT_LABELS,
  CoreBlockStyleOverride,
  CoreElementKey,
  ImportedLogosConfig,
  READY_STATEMENT_TEXT_LIBRARY,
} from '../types/certificates';
import {
  appendCertBatchRegistryEntry,
  assignBatchSerials,
  buildWhatsAppMessageText,
  buildWhatsAppUrl,
  exportBatchExcel,
  exportBatchPngsZip,
  exportBatchSinglePdf,
  exportBatchStandaloneHtml,
  exportBatchWordDocx,
  exportBatchZipPdfs,
  exportSingleCertificateFile,
  formatRecipientDisplayName,
  loadCertBatchRegistry,
  loadCertFavoriteIds,
  loadCertWorkflowSnapshot,
  loadSavedCustomCertTemplates,
  parseRecipientsFromAnyFile,
  parseRecipientsFromSmartText,
  saveCertFavoriteIds,
  saveCertWorkflowSnapshot,
  saveCustomCertTemplates,
  smartAutoFixBatch,
  smartFixRecipientNames,
  unifyBatchDates,
  unifyBatchGrades,
  validateRecipientRow,
  validateRecipientsBatch,
} from '../utils/certificateBatchEngine';
import { normalizeArabicTextStrict } from '../utils/cvSmartSuite';
import {
  loadImportedLogos,
  LOGOS_CHANGED_EVENT,
} from '../utils/logosAndAttachments';
import { copyTextToClipboard } from '../utils/storageAndBackup';
import { AttachmentsManagerModal } from './AttachmentsManagerModal';
import {
  buildCoreBlockDraft,
  buildFreeElementDraft,
  CertificateElementModal,
  UnifiedModalDraft,
} from './CertificateElementModal';
import { ImportLogosModal } from './ImportLogosModal';
import { OfficialCertificateCanvas } from './OfficialCertificateCanvas';
import {
  SmartImageEnhancerModal,
  SmartImageEnhancerTarget,
} from './SmartImageEnhancerModal';
import { TemplateCreatorModal } from './TemplateCreatorModal';

interface CertificatesStatementsStudioProps {
  buttonRadiusClass: string;
  onNotify: (msg: string) => void;
}

const ELEMENT_PALETTE_ITEMS: {
  kind: CertCanvasElementKind;
  label: string;
  defaultText: string;
  defaultFontSize: number;
  defaultColor: string;
}[] = [
  { kind: 'free-text', label: 'نص حر', defaultText: 'نص مخصص قابل للتعديل', defaultFontSize: 20, defaultColor: '#1A237E' },
  { kind: 'name', label: 'الاسم', defaultText: '[الاسم]', defaultFontSize: 26, defaultColor: '#000000' },
  { kind: 'date', label: 'التاريخ', defaultText: 'التاريخ: [التاريخ]', defaultFontSize: 16, defaultColor: '#1E293B' },
  { kind: 'signature', label: 'التوقيع', defaultText: 'توقيع: د / أيمن الجمال', defaultFontSize: 18, defaultColor: '#1A237E' },
  { kind: 'stamp', label: 'الختم', defaultText: 'ختم المديرية المعتمد', defaultFontSize: 14, defaultColor: '#B71C1C' },
  { kind: 'logo', label: 'الشعار', defaultText: '', defaultFontSize: 14, defaultColor: '#1A237E' },
  { kind: 'photo', label: 'صورة', defaultText: '', defaultFontSize: 14, defaultColor: '#1A237E' },
  { kind: 'divider', label: 'خط فاصل', defaultText: '', defaultFontSize: 14, defaultColor: '#F59E0B' },
  { kind: 'serial', label: 'رقم تسلسلي', defaultText: 'الرقم: [التسلسلي]', defaultFontSize: 14, defaultColor: '#334155' },
  { kind: 'qr', label: 'QR Code', defaultText: '', defaultFontSize: 14, defaultColor: '#0F172A' },
];

const WORKFLOW_STEPS: { id: CertWorkflowStep; title: string }[] = [
  { id: 1, title: '1. اختيار القالب' },
  { id: 2, title: '2. إرفاق البيانات' },
  { id: 3, title: '3. توليد الشهادات' },
  { id: 4, title: '4. التعديل والمراجعة' },
  { id: 5, title: '5. التصدير' },
];

export const CertificatesStatementsStudio: React.FC<CertificatesStatementsStudioProps> = ({
  buttonRadiusClass,
  onNotify,
}) => {
  const savedSnap = useMemo(() => loadCertWorkflowSnapshot(), []);

  // 5-Step Workflow State (starts ready on Step 4 with all 25 certificates generated & browsable)
  const [workflowStep, setWorkflowStep] = useState<CertWorkflowStep>(4);
  const [completedSteps, setCompletedSteps] = useState<CertWorkflowStep[]>([1, 2, 3]);
  const [showResumeBanner, setShowResumeBanner] = useState<boolean>(() => Boolean(savedSnap));

  // Step 1 Filters & Library
  const [templateFilter, setTemplateFilter] = useState<
    'all' | 'certificate' | 'statement' | 'favorite' | 'custom'
  >('all');
  const [templateSearch, setTemplateSearch] = useState<string>('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadCertFavoriteIds());
  const [customTemplates, setCustomTemplates] = useState<CertificateTemplateDef[]>(() =>
    loadSavedCustomCertTemplates()
  );
  const [activeTemplate, setActiveTemplate] = useState<CertificateTemplateDef>(
    () => OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE
  );
  const [previewedTemplateCard, setPreviewedTemplateCard] =
    useState<CertificateTemplateDef | null>(null);
  const [templateEditorOpen, setTemplateEditorOpen] = useState<boolean>(false);
  const [confirmOverwriteTpl, setConfirmOverwriteTpl] = useState<boolean>(false);
  const [applyTplEditsToOldBatches, setApplyTplEditsToOldBatches] =
    useState<boolean>(false);
  const [templateCreatorOpen, setTemplateCreatorOpen] = useState<boolean>(false);

  // Batch Recipients
  const [recipients, setRecipients] = useState<CertRecipientRow[]>(
    () => DEFAULT_OFFICIAL_BEHEIRA_RECIPIENTS
  );
  const [activePreviewIndex, setActivePreviewIndex] = useState<number>(0);
  const [generatedActive, setGeneratedActive] = useState<boolean>(true);

  // Interactive Canvas Elements & Core Blocks Layout + Undo/Redo
  const [canvasElements, setCanvasElements] = useState<CertCanvasElement[]>(
    () => OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE.defaultElements || []
  );
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<CertSelectionTarget | null>(null);
  const [historyStack, setHistoryStack] = useState<
    { tpl: CertificateTemplateDef; els: CertCanvasElement[] }[]
  >([]);
  const [redoStack, setRedoStack] = useState<
    { tpl: CertificateTemplateDef; els: CertCanvasElement[] }[]
  >([]);
  const [addFieldMenuOpen, setAddFieldMenuOpen] = useState<boolean>(false);

  // Drag Banner State ([حفظ المكان الجديد] / [رجع مكانه الأصلي])
  const [dragConfirmBar, setDragConfirmBar] = useState<{ label: string } | null>(null);
  const [preDragSnapshot, setPreDragSnapshot] = useState<{
    tpl: CertificateTemplateDef;
    els: CertCanvasElement[];
    rec: CertRecipientRow[];
  } | null>(null);

  // Unified Single-Tap Modal Editor State
  const [modalDraft, setModalDraft] = useState<UnifiedModalDraft | null>(null);
  const [modalOpen, setModalOpen] = useState<boolean>(false);

  // Step 2 / Step 3 helpers
  const [importMethodTab, setImportMethodTab] = useState<'file' | 'paste' | 'manual'>(
    'file'
  );
  const [smartPasteText, setSmartPasteText] = useState<string>('');
  const [unifiedDateValue, setUnifiedDateValue] = useState<string>('2026/05/01');
  const [showFirst3PreviewModal, setShowFirst3PreviewModal] = useState<boolean>(false);
  const [generationProgress, setGenerationProgress] = useState<{
    active: boolean;
    done: number;
    total: number;
  } | null>(null);

  // Extras (QR hidden by default to match the clean official Beheira photo; toggleable anytime)
  const [showQrOnCard, setShowQrOnCard] = useState<boolean>(false);
  const [customSignatureUrl, setCustomSignatureUrl] = useState<string>('');
  const [customStampUrl, setCustomStampUrl] = useState<string>('');
  const [saveTemplateName, setSaveTemplateName] = useState<string>('');
  const [editThisCardOnly, setEditThisCardOnly] = useState<boolean>(false);
  const [templateLayoutLocked, setTemplateLayoutLocked] = useState<boolean>(true);
  const [batchBusyLabel, setBatchBusyLabel] = useState<string>('');
  const [batchProgress, setBatchProgress] = useState<{
    percent: number;
    label: string;
  } | null>(null);
  const [exportErrorBanner, setExportErrorBanner] = useState<string>('');

  // Imported Persistent Logos (Right + Left) + Attachments + Local Smart Image Enhancer
  const [importedLogos, setImportedLogos] = useState<ImportedLogosConfig>(() =>
    loadImportedLogos()
  );
  const [importLogosModalOpen, setImportLogosModalOpen] = useState<boolean>(false);
  const [attachmentsModalOpen, setAttachmentsModalOpen] = useState<boolean>(false);
  const [enhancerState, setEnhancerState] = useState<{
    open: boolean;
    target: SmartImageEnhancerTarget | null;
    onSave?: (enhancedUrl: string, originalUrl: string) => void;
    onRestore?: (originalUrl: string) => void;
  }>({ open: false, target: null });
  const [savedOriginalBgUrl, setSavedOriginalBgUrl] = useState<string>('');

  const [lastExportSummary, setLastExportSummary] = useState<{
    mode:
      | 'single-pdf'
      | 'single-html'
      | 'zip-pdfs'
      | 'zip-pngs'
      | 'word'
      | 'excel'
      | 'single-card-pdf'
      | 'single-card-png'
      | 'single-card-jpg';
    label: string;
  } | null>(null);
  const [showWhatsAppPanel, setShowWhatsAppPanel] = useState<boolean>(false);
  const [registryList, setRegistryList] = useState<CertBatchRegistryEntry[]>(() =>
    loadCertBatchRegistry()
  );

  useEffect(() => {
    const syncLogos = () => setImportedLogos(loadImportedLogos());
    window.addEventListener(LOGOS_CHANGED_EVENT, syncLogos);
    window.addEventListener('storage', syncLogos);
    return () => {
      window.removeEventListener(LOGOS_CHANGED_EVENT, syncLogos);
      window.removeEventListener('storage', syncLogos);
    };
  }, []);

  // Preview Scaling for responsive 1123x794 canvas
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState<number>(0.68);
  const batchCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Hidden file inputs
  const anyFileInputRef = useRef<HTMLInputElement | null>(null);
  const rightLogoInputRef = useRef<HTMLInputElement | null>(null);
  const leftLogoInputRef = useRef<HTMLInputElement | null>(null);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);
  const stampInputRef = useRef<HTMLInputElement | null>(null);
  const elementImageInputRef = useRef<{
    kind: 'logo' | 'photo';
    elRef: HTMLInputElement | null;
  }>({ kind: 'logo', elRef: null });

  useEffect(() => {
    const updateScale = () => {
      const el = previewStageRef.current;
      if (!el) return;
      const available = el.clientWidth - 24;
      setPreviewScale(Math.min(0.92, Math.max(0.28, available / 1123)));
    };
    updateScale();
    const obs = new ResizeObserver(updateScale);
    if (previewStageRef.current) obs.observe(previewStageRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [workflowStep]);

  // Auto-save snapshot gently on key changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveCertWorkflowSnapshot({
        savedAt: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        step: workflowStep,
        template: activeTemplate,
        elements: canvasElements,
        recipients,
        completedSteps,
        showQrOnCard,
        customSignatureUrl,
        customStampUrl,
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    workflowStep,
    activeTemplate,
    canvasElements,
    recipients,
    completedSteps,
    showQrOnCard,
    customSignatureUrl,
    customStampUrl,
  ]);

  const validation = useMemo(() => validateRecipientsBatch(recipients), [recipients]);
  const safeIndex = Math.min(activePreviewIndex, Math.max(0, recipients.length - 1));
  const currentRecipient: CertRecipientRow = recipients[safeIndex] || {
    id: 'fallback',
    serial: 'CERT-2026-001',
    fullName: 'اسامه حسن على الصماد',
    roleOrCourse: 'المدير الفني والإداري للمركز',
    branch: 'الابعادية',
    grade: '',
    dateStr: '1/10/2022',
    phone: '00201069579757',
    status: 'valid',
    issues: [],
  };

  const allCombinedTemplates = useMemo(
    () => [...ALL_INITIAL_CERT_TEMPLATES, ...customTemplates],
    [customTemplates]
  );

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return allCombinedTemplates.filter((tpl) => {
      if (templateFilter === 'statement' && tpl.kind !== 'statement') return false;
      if (templateFilter === 'certificate' && tpl.kind !== 'certificate') return false;
      if (templateFilter === 'favorite' && !favoriteIds.includes(tpl.id)) return false;
      if (templateFilter === 'custom' && !tpl.isCustomSaved) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        (tpl.description || '').toLowerCase().includes(q) ||
        tpl.headerTitle.toLowerCase().includes(q)
      );
    });
  }, [allCombinedTemplates, templateFilter, templateSearch, favoriteIds]);

  const markStepCompleted = (step: CertWorkflowStep) => {
    setCompletedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
  };

  const goToStep = (next: CertWorkflowStep) => {
    setWorkflowStep(next);
  };

  const pushHistory = () => {
    setHistoryStack((prev) => [
      ...prev.slice(-24),
      { tpl: activeTemplate, els: canvasElements },
    ]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const prevItem = historyStack[historyStack.length - 1];
    setRedoStack((r) => [...r, { tpl: activeTemplate, els: canvasElements }]);
    setHistoryStack((h) => h.slice(0, -1));
    setActiveTemplate(prevItem.tpl);
    setCanvasElements(prevItem.els);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextItem = redoStack[redoStack.length - 1];
    setHistoryStack((h) => [...h, { tpl: activeTemplate, els: canvasElements }]);
    setRedoStack((r) => r.slice(0, -1));
    setActiveTemplate(nextItem.tpl);
    setCanvasElements(nextItem.els);
  };

  const toggleFavoriteTemplate = (id: string) => {
    const next = favoriteIds.includes(id)
      ? favoriteIds.filter((f) => f !== id)
      : [...favoriteIds, id];
    setFavoriteIds(next);
    saveCertFavoriteIds(next);
  };

  const handleSelectTemplate = (tpl: CertificateTemplateDef, advanceToStep2 = false) => {
    pushHistory();
    setActiveTemplate(tpl);
    setCanvasElements(tpl.defaultElements || []);
    setSelectedElementId(null);
    setSelectedTarget(null);
    markStepCompleted(1);
    onNotify(`تم تفعيل القالب: ${tpl.name} ✓`);
    if (advanceToStep2) {
      setWorkflowStep(2);
    }
  };

  const updateTemplateField = (patch: Partial<CertificateTemplateDef>) => {
    pushHistory();
    setActiveTemplate((prev) => ({ ...prev, ...patch }));
  };

  const handleAddElement = (kind: CertCanvasElementKind, imageDataUrl?: string) => {
    const preset = ELEMENT_PALETTE_ITEMS.find((p) => p.kind === kind)!;
    pushHistory();
    const newEl: CertCanvasElement = {
      id: `cel-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      label: preset.label,
      text: preset.defaultText,
      xPercent: 50,
      yPercent: 50,
      widthPercent: kind === 'divider' ? 50 : kind === 'qr' || kind === 'stamp' ? 12 : 28,
      fontSizePx: preset.defaultFontSize,
      fontId: 'cairo',
      color: preset.defaultColor,
      bold: kind === 'name' || kind === 'free-text',
      italic: false,
      underline: false,
      align: 'center',
      rotationDeg: 0,
      locked: false,
      zIndex: 25 + canvasElements.length,
      imageDataUrl,
    };
    setCanvasElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    setSelectedTarget({ source: 'free', id: newEl.id });
    setAddFieldMenuOpen(false);
    onNotify(`تمت إضافة "${preset.label}" في منتصف اللوحة — اسحبه أو اضغط عليه لتعديله`);
  };

  const handleUpdateElement = (id: string, patch: Partial<CertCanvasElement>) => {
    if (!preDragSnapshot) {
      setPreDragSnapshot({
        tpl: activeTemplate,
        els: canvasElements,
        rec: recipients,
      });
    }
    if (editThisCardOnly && currentRecipient) {
      const baseList = currentRecipient.perCardElementsOverride || canvasElements;
      const updatedList = baseList.map((el) => (el.id === id ? { ...el, ...patch } : el));
      setRecipients((prev) =>
        prev.map((r, idx) =>
          idx === safeIndex ? { ...r, perCardElementsOverride: updatedList } : r
        )
      );
      return;
    }
    setCanvasElements((prev) =>
      prev.map((el) => (el.id === id ? { ...el, ...patch } : el))
    );
  };

  const handleUpdateCoreBlock = (
    key: CoreElementKey,
    patch: Partial<CoreBlockStyleOverride>
  ) => {
    if (!preDragSnapshot) {
      setPreDragSnapshot({
        tpl: activeTemplate,
        els: canvasElements,
        rec: recipients,
      });
    }
    if (editThisCardOnly && currentRecipient) {
      const existing = currentRecipient.perCardCoreBlocksOverride || {};
      const nextMap: Partial<Record<CoreElementKey, CoreBlockStyleOverride>> = {
        ...existing,
        [key]: { ...(existing[key] || {}), ...patch },
      };
      setRecipients((prev) =>
        prev.map((r, idx) =>
          idx === safeIndex ? { ...r, perCardCoreBlocksOverride: nextMap } : r
        )
      );
      return;
    }
    setActiveTemplate((prev) => ({
      ...prev,
      coreBlocks: {
        ...(prev.coreBlocks || {}),
        [key]: { ...(prev.coreBlocks?.[key] || {}), ...patch },
      },
    }));
  };

  // Single-tap Modal Openers for ANY core block or free element
  const handleOpenCoreModal = (key: CoreElementKey) => {
    const ov = editThisCardOnly
      ? {
          ...(activeTemplate.coreBlocks?.[key] || {}),
          ...(currentRecipient.perCardCoreBlocksOverride?.[key] || {}),
        }
      : activeTemplate.coreBlocks?.[key];

    const textMap: Record<CoreElementKey, string> = {
      'right-logo': activeTemplate.rightEntityTitle,
      'left-logo': activeTemplate.leftEntityTitle,
      'header-title': activeTemplate.headerTitle,
      stars: '★★★★★',
      'intro-line': activeTemplate.introLine,
      'recipient-name': currentRecipient.fullName,
      'body-before': activeTemplate.bodyParagraphBeforeName,
      'recipient-role': currentRecipient.roleOrCourse,
      'body-after': activeTemplate.bodyParagraphAfterRole,
      'closing-line': activeTemplate.closingLine,
      signer: activeTemplate.signerName,
      stamp: activeTemplate.rightEntityTitle,
      serial: currentRecipient.serial,
      qr: '',
    };

    const imgMap: Partial<Record<CoreElementKey, string>> = {
      'right-logo': activeTemplate.rightLogoDataUrl || '',
      'left-logo': activeTemplate.leftLogoDataUrl || '',
      stamp: customStampUrl || '',
    };

    const built = buildCoreBlockDraft(
      key,
      activeTemplate,
      textMap[key] || '',
      imgMap[key] || '',
      ov
    );
    if (key === 'recipient-name') {
      built.titlePrefix = currentRecipient.titlePrefix ?? '';
    }
    setModalDraft(built);
    setModalOpen(true);
  };

  const handleOpenFreeModal = (el: CertCanvasElement) => {
    setModalDraft(buildFreeElementDraft(el));
    setModalOpen(true);
  };

  const handleSaveModalDraft = (
    updated: UnifiedModalDraft,
    applyScope: 'current' | 'single' | 'all'
  ) => {
    pushHistory();
    const singleOnly =
      applyScope === 'single' || (applyScope === 'current' && editThisCardOnly);

    if (updated.source === 'core' && updated.coreKey) {
      const k = updated.coreKey;
      const blockPatch: CoreBlockStyleOverride = {
        dxPercent: updated.dxPercent,
        dyPercent: updated.dyPercent,
        scale: updated.scale,
        fontSizePx: updated.fontSizePx,
        fontId: updated.fontId,
        color: updated.color,
        bold: updated.bold,
        italic: updated.italic,
        underline: updated.underline,
        align: updated.align,
        rotationDeg: updated.rotationDeg,
        locked: updated.locked,
        zIndex: updated.zIndex,
        opacity: updated.opacity,
        frameBorder: updated.frameBorder,
        frameColor: updated.frameColor,
        hidden: updated.hidden,
        textOverride: updated.text,
        imageDataUrl: updated.imageDataUrl,
      };

      if (singleOnly) {
        if (k === 'recipient-name') {
          setRecipients((prev) =>
            prev.map((r, idx) =>
              idx === safeIndex
                ? validateRecipientRow({
                    ...r,
                    fullName: updated.text,
                    titlePrefix: updated.titlePrefix ?? r.titlePrefix ?? '',
                  })
                : r
            )
          );
        } else if (k === 'recipient-role') {
          setRecipients((prev) =>
            prev.map((r, idx) =>
              idx === safeIndex
                ? validateRecipientRow({ ...r, roleOrCourse: updated.text })
                : r
            )
          );
        } else if (k === 'serial') {
          setRecipients((prev) =>
            prev.map((r, idx) =>
              idx === safeIndex ? { ...r, serial: updated.text } : r
            )
          );
        }
        setRecipients((prev) =>
          prev.map((r, idx) =>
            idx === safeIndex
              ? {
                  ...r,
                  perCardCoreBlocksOverride: {
                    ...(r.perCardCoreBlocksOverride || {}),
                    [k]: blockPatch,
                  },
                }
              : r
          )
        );
        onNotify(`تم حفظ تعديل "${updated.label}" لهذه الشهادة فقط ✓`);
      } else {
        // Apply to template / all cards
        const tplPatch: Partial<CertificateTemplateDef> = {
          coreBlocks: {
            ...(activeTemplate.coreBlocks || {}),
            [k]: blockPatch,
          },
        };
        if (k === 'header-title') tplPatch.headerTitle = updated.text;
        if (k === 'intro-line') tplPatch.introLine = updated.text;
        if (k === 'body-before') tplPatch.bodyParagraphBeforeName = updated.text;
        if (k === 'body-after') tplPatch.bodyParagraphAfterRole = updated.text;
        if (k === 'closing-line') tplPatch.closingLine = updated.text;
        if (k === 'signer') tplPatch.signerName = updated.text;
        if (k === 'right-logo' && updated.imageDataUrl) {
          tplPatch.rightLogoDataUrl = updated.imageDataUrl;
        }
        if (k === 'left-logo' && updated.imageDataUrl) {
          tplPatch.leftLogoDataUrl = updated.imageDataUrl;
        }
        if (k === 'stamp' && updated.imageDataUrl) {
          setCustomStampUrl(updated.imageDataUrl);
        }
        if (k === 'recipient-name') {
          setRecipients((prev) =>
            prev.map((r, idx) =>
              idx === safeIndex
                ? validateRecipientRow({
                    ...r,
                    fullName: updated.text,
                    titlePrefix: updated.titlePrefix ?? r.titlePrefix ?? '',
                  })
                : r
            )
          );
        } else if (k === 'recipient-role') {
          setRecipients((prev) =>
            prev.map((r, idx) =>
              idx === safeIndex
                ? validateRecipientRow({ ...r, roleOrCourse: updated.text })
                : r
            )
          );
        }

        setActiveTemplate((prev) => ({ ...prev, ...tplPatch }));
        if (applyScope === 'all') {
          setRecipients((prev) =>
            prev.map((r) => ({ ...r, perCardCoreBlocksOverride: undefined }))
          );
        }
        onNotify(`تم حفظ وتعميم تعديل "${updated.label}" على جميع الشهادات ✓`);
      }
    } else if (updated.source === 'free' && updated.freeId) {
      const elPatch: Partial<CertCanvasElement> = {
        text: updated.text,
        fontSizePx: updated.fontSizePx,
        fontId: updated.fontId,
        color: updated.color,
        bold: updated.bold,
        italic: updated.italic,
        underline: updated.underline,
        align: updated.align,
        rotationDeg: updated.rotationDeg,
        locked: updated.locked,
        zIndex: updated.zIndex,
        xPercent: updated.xPercent,
        yPercent: updated.yPercent,
        widthPercent: updated.widthPercent,
        opacity: updated.opacity,
        frameBorder: updated.frameBorder,
        frameColor: updated.frameColor,
        imageDataUrl: updated.imageDataUrl,
      };
      if (singleOnly) {
        const baseList = currentRecipient.perCardElementsOverride || canvasElements;
        const nextList = baseList.map((el) =>
          el.id === updated.freeId ? { ...el, ...elPatch } : el
        );
        setRecipients((prev) =>
          prev.map((r, idx) =>
            idx === safeIndex ? { ...r, perCardElementsOverride: nextList } : r
          )
        );
        onNotify(`تم تطبيق التعديل على هذه الشهادة فقط ✓`);
      } else {
        setCanvasElements((prev) =>
          prev.map((el) => (el.id === updated.freeId ? { ...el, ...elPatch } : el))
        );
        if (applyScope === 'all') {
          setRecipients((prev) =>
            prev.map((r) => ({ ...r, perCardElementsOverride: undefined }))
          );
        }
        onNotify(`تم حفظ تعديل "${updated.label}" وتطبيقه بنجاح ✓`);
      }
    }

    setModalOpen(false);
  };

  const handleDeleteFromModal = (updated: UnifiedModalDraft) => {
    pushHistory();
    if (updated.source === 'free' && updated.freeId) {
      setCanvasElements((prev) => prev.filter((el) => el.id !== updated.freeId));
      setSelectedElementId(null);
      setSelectedTarget(null);
      onNotify(`تم حذف العنصر "${updated.label}"`);
    } else if (updated.source === 'core' && updated.coreKey) {
      handleUpdateCoreBlock(updated.coreKey, { hidden: !updated.hidden });
      onNotify(
        updated.hidden
          ? `تم إظهار "${updated.label}" مجدداً`
          : `تم إخفاء "${updated.label}" من الشهادة`
      );
    }
  };

  const handleDuplicateFromModal = (updated: UnifiedModalDraft) => {
    pushHistory();
    const copy: CertCanvasElement = {
      id: `cel-copy-${Date.now()}`,
      kind: updated.imageDataUrl ? 'photo' : 'free-text',
      label: `نسخة: ${updated.label}`,
      text: updated.text,
      xPercent: updated.source === 'free' ? Math.min(88, updated.xPercent + 4) : 54,
      yPercent: updated.source === 'free' ? Math.min(88, updated.yPercent + 4) : 54,
      widthPercent: Math.min(60, Math.max(18, updated.widthPercent)),
      fontSizePx: updated.fontSizePx,
      fontId: updated.fontId,
      color: updated.color,
      bold: updated.bold,
      italic: updated.italic,
      underline: updated.underline,
      align: updated.align,
      rotationDeg: updated.rotationDeg,
      locked: false,
      zIndex: 30 + canvasElements.length,
      imageDataUrl: updated.imageDataUrl || undefined,
    };
    setCanvasElements((prev) => [...prev, copy]);
    onNotify(`تم نسخ "${updated.label}" كعنصر حر قابل للسحب والتحريك ✓`);
  };

  const handleAutoRedistribute = () => {
    pushHistory();
    setActiveTemplate((prev) => ({ ...prev, coreBlocks: undefined }));
    setRecipients((prev) =>
      prev.map((r) => ({ ...r, perCardCoreBlocksOverride: undefined }))
    );
    setCanvasElements((prev) =>
      prev.map((el, idx) => ({
        ...el,
        xPercent: 50,
        yPercent: Math.min(88, 25 + idx * 11),
      }))
    );
    setDragConfirmBar(null);
    setPreDragSnapshot(null);
    onNotify('📐 تمت إعادة توزيع وتوسيط كافة العناصر تلقائياً بنجاح ✓');
  };

  const handleToggleLockSelected = () => {
    if (!selectedTarget) {
      onNotify('اضغط على أي عنصر في الشهادة أولاً لقفل مكانه أو فك قفله');
      return;
    }
    if (selectedTarget.source === 'core') {
      const curLocked = Boolean(activeTemplate.coreBlocks?.[selectedTarget.key]?.locked);
      handleUpdateCoreBlock(selectedTarget.key, { locked: !curLocked });
      onNotify(
        !curLocked
          ? `🔒 تم قفل مكان "${CORE_ELEMENT_LABELS[selectedTarget.key]}"`
          : `🔓 تم فك قفل "${CORE_ELEMENT_LABELS[selectedTarget.key]}"`
      );
    } else {
      const targetEl = canvasElements.find((e) => e.id === selectedTarget.id);
      if (targetEl) {
        handleUpdateElement(targetEl.id, { locked: !targetEl.locked });
        onNotify(!targetEl.locked ? `🔒 تم قفل "${targetEl.label}"` : `🔓 تم فك القفل`);
      }
    }
  };

  const handleSmartImproveTemplateText = () => {
    pushHistory();
    setActiveTemplate((prev) => ({
      ...prev,
      headerTitle: normalizeArabicTextStrict(prev.headerTitle),
      introLine: normalizeArabicTextStrict(prev.introLine),
      bodyParagraphBeforeName: normalizeArabicTextStrict(prev.bodyParagraphBeforeName),
      bodyParagraphAfterRole: normalizeArabicTextStrict(prev.bodyParagraphAfterRole),
      closingLine: normalizeArabicTextStrict(prev.closingLine),
    }));
    onNotify('✨ تم تنقيح وتحسين صياغة الإفادة / الشهادة لغوياً بنجاح');
  };

  const handleSaveModifiedTemplateAsNew = () => {
    const title = saveTemplateName.trim() || `${activeTemplate.name} (نسخة معدلة)`;
    const saved: CertificateTemplateDef = {
      ...activeTemplate,
      id: `custom-tpl-${Date.now()}`,
      name: title,
      isDefaultOfficial: false,
      isCustomSaved: true,
      defaultElements: canvasElements,
    };
    const next = [saved, ...customTemplates];
    setCustomTemplates(next);
    saveCustomCertTemplates(next);
    setActiveTemplate(saved);
    setSaveTemplateName('');
    onNotify(`تم حفظ القالب "${title}" كقالب جديد ✓`);
  };

  const handleOverwriteSameTemplate = () => {
    const updatedTpl: CertificateTemplateDef = {
      ...activeTemplate,
      defaultElements: canvasElements,
    };
    if (activeTemplate.isCustomSaved) {
      const next = customTemplates.map((t) =>
        t.id === updatedTpl.id ? updatedTpl : t
      );
      setCustomTemplates(next);
      saveCustomCertTemplates(next);
    } else {
      // Save custom override alongside custom list so built-in defaults can always be restored
      const next = [
        { ...updatedTpl, isCustomSaved: true },
        ...customTemplates.filter((t) => t.id !== updatedTpl.id),
      ];
      setCustomTemplates(next);
      saveCustomCertTemplates(next);
    }
    if (applyTplEditsToOldBatches && registryList.length > 0) {
      onNotify('تم حفظ القالب وتطبيق تعديلات التصميم على السجلات المرتبطة ✓');
    } else {
      onNotify(`تم حفظ التعديلات على القالب "${updatedTpl.name}" ✓`);
    }
    setConfirmOverwriteTpl(false);
  };

  const handleRestoreOriginalTemplate = () => {
    const orig = ALL_INITIAL_CERT_TEMPLATES.find((t) => t.id === activeTemplate.id);
    if (orig) {
      setActiveTemplate(orig);
      setCanvasElements(orig.defaultElements || []);
      onNotify(`تمت استعادة النسخة الأصلية من "${orig.name}" ✓`);
    } else {
      setActiveTemplate(OFFICIAL_BEHEIRA_STATEMENT_TEMPLATE);
      onNotify('تمت استعادة القالب الرسمي الأصلي لمديرية الشباب والرياضة بالبحيرة ✓');
    }
  };

  const handleUploadImageFile = (
    file: File,
    onDone: (dataUrl: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onDone(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImportAnyFile = async (file: File) => {
    try {
      const parsed = await parseRecipientsFromAnyFile(file);
      if (parsed.length === 0) {
        onNotify('لم يتم العثور على صفوف أسماء صالحة داخل الملف');
        return;
      }
      setRecipients(parsed);
      setActivePreviewIndex(0);
      setGeneratedActive(true);
      markStepCompleted(2);
      onNotify(`تم استيراد ${parsed.length} مستلم من «${file.name}» بنجاح ✓`);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'تعذر قراءة الملف، جرب Excel (.xlsx/.csv) أو Word (.docx) أو PDF أو TXT'
      );
    }
  };

  const handleDownloadSampleExcel = () => {
    const rows = [
      {
        اللقب: 'د /',
        الاسم: 'ماريز كرم عطيه زكي',
        'الوظيفة / الدورة': 'أخصائية تخاطب',
        الفرع: 'الابعادية',
        التقدير: '',
        التاريخ: '1/2/2024',
        'رقم الشهادة': 'CERT-2026-005',
        ملاحظات: 'مركز التأهيل والتخاطب',
        الهاتف: '',
      },
      {
        اللقب: 'السيد /',
        الاسم: 'اسامه حسن على الصماد',
        'الوظيفة / الدورة': 'المدير الفني والإداري للمركز',
        الفرع: 'الابعادية',
        التقدير: '',
        التاريخ: '1/10/2022',
        'رقم الشهادة': 'CERT-2026-024',
        ملاحظات: 'الإدارة الفنية',
        الهاتف: '00201069579757',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'المستلمون');
    XLSX.writeFile(wb, 'نموذج-استيراد-الشهادات-والإفادات.xlsx');
    onNotify('تم تحميل ملف Excel النموذجي بجميع الأعمدة (بما فيها عمود اللقب) ✓');
  };

  const handleParseSmartPaste = () => {
    const parsed = parseRecipientsFromSmartText(smartPasteText);
    if (parsed.length === 0) {
      onNotify('الصق أسطر الأسماء أولاً للتحليل الذكي');
      return;
    }
    setRecipients(parsed);
    setActivePreviewIndex(0);
    setGeneratedActive(true);
    markStepCompleted(2);
    onNotify(`تم تفريغ ${parsed.length} اسم تلقائياً من النص ✓`);
  };

  const handleRunGenerationWithProgress = () => {
    if (recipients.length === 0) {
      onNotify('أضف مستلماً واحداً على الأقل في الخطوة 2 قبل التوليد');
      setWorkflowStep(2);
      return;
    }
    if (validation.missingCount > 0) {
      setWorkflowStep(2);
      onNotify(
        `بوابة الجودة: ${validation.summaryBadge} — أكمل البيانات الناقصة أو اضغط «إصلاح تلقائي لكل الأخطاء»`
      );
      return;
    }

    const total = recipients.length;
    setGenerationProgress({ active: true, done: 0, total });
    let current = 0;
    const stepSize = Math.max(1, Math.ceil(total / 8));
    const timer = window.setInterval(() => {
      current = Math.min(total, current + stepSize);
      setGenerationProgress({ active: true, done: current, total });
      if (current >= total) {
        window.clearInterval(timer);
        setTimeout(() => {
          setGenerationProgress(null);
          setGeneratedActive(true);
          setActivePreviewIndex(0);
          markStepCompleted(1);
          markStepCompleted(2);
          markStepCompleted(3);
          setWorkflowStep(4);

          const entry: CertBatchRegistryEntry = {
            id: `batch-${Date.now()}`,
            createdAt: new Date().toLocaleString('ar-EG', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }),
            templateId: activeTemplate.id,
            templateName: activeTemplate.name,
            kind: activeTemplate.kind,
            count: recipients.length,
            names: recipients.map((r) => r.fullName),
            recipients,
          };
          setRegistryList(appendCertBatchRegistryEntry(entry));
          onNotify(
            `✨ تم توليد ${total} ${
              activeTemplate.kind === 'statement' ? 'إفادة' : 'شهادة'
            } بنجاح — انتقلت الآن لمرحلة التعديل والمراجعة!`
          );
        }, 250);
      }
    }, 65);
  };

  const ensureQualityGatePassed = (): boolean => {
    if (recipients.length === 0) {
      onNotify('لا توجد أسماء للتصدير');
      return false;
    }
    if (validation.missingCount > 0) {
      onNotify(`توقف التصدير: ${validation.summaryBadge} — أكمل الحقول الناقصة أولاً`);
      return false;
    }
    return true;
  };

  const collectBatchCardItems = () => {
    return recipients
      .map((rec) => ({
        el: batchCardRefs.current[rec.id],
        recipient: rec,
        kind: activeTemplate.kind as CertificateKind,
      }))
      .filter(
        (item): item is { el: HTMLDivElement; recipient: CertRecipientRow; kind: CertificateKind } =>
          Boolean(item.el)
      );
  };

  const handleRunBatchExport = async (
    mode:
      | 'single-pdf'
      | 'single-html'
      | 'zip-pdfs'
      | 'zip-pngs'
      | 'word'
      | 'excel'
      | 'single-card-pdf'
      | 'single-card-png'
      | 'single-card-jpg'
  ) => {
    setExportErrorBanner('');
    if (!ensureQualityGatePassed()) return;

    const onProgress = (percent: number, label: string) => {
      setBatchProgress({ percent, label });
      setBatchBusyLabel(label);
    };

    if (mode === 'excel') {
      try {
        onProgress(35, 'جاري التصدير... 35%');
        const fname = `بيانات-${activeTemplate.kind === 'statement' ? 'إفادات' : 'شهادات'}-${recipients.length}.xlsx`;
        exportBatchExcel(recipients, fname);
        onProgress(100, 'جاري التصدير... 100%');
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تصدير ملف Excel بنجاح (${fname}) ✓`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر تصدير ملف Excel';
        setExportErrorBanner(`فشل تصدير Excel: ${msg}`);
        onNotify(`فشل تصدير Excel: ${msg}`);
      } finally {
        setTimeout(() => {
          setBatchProgress(null);
          setBatchBusyLabel('');
        }, 1200);
      }
      return;
    }

    if (
      mode === 'single-card-pdf' ||
      mode === 'single-card-png' ||
      mode === 'single-card-jpg'
    ) {
      const targetEl = batchCardRefs.current[currentRecipient.id];
      if (!targetEl) {
        onNotify('جارٍ تحضير البطاقة، حاول مجدداً');
        return;
      }
      const fmt =
        mode === 'single-card-png'
          ? 'png'
          : mode === 'single-card-jpg'
            ? 'jpg'
            : 'pdf';
      onProgress(10, 'جاري التصدير... 10%');
      try {
        const fname = await exportSingleCertificateFile(
          targetEl,
          currentRecipient,
          activeTemplate.kind,
          fmt,
          onProgress
        );
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تنزيل "${fname}" بنجاح ✓`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء تصدير الشهادة';
        setExportErrorBanner(`تعذر تصدير الملف (${fmt.toUpperCase()}): ${msg}`);
        onNotify(`تعذر التصدير: ${msg}`);
      } finally {
        setTimeout(() => {
          setBatchProgress(null);
          setBatchBusyLabel('');
        }, 1200);
      }
      return;
    }

    if (mode === 'word') {
      onProgress(15, 'جاري التصدير... 15% (بناء Word)');
      try {
        const fname = `دفعة-${activeTemplate.kind === 'statement' ? 'إفادات' : 'شهادات'}-${recipients.length}.docx`;
        await exportBatchWordDocx(recipients, activeTemplate, fname);
        onProgress(100, 'جاري التصدير... 100%');
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تصدير ${recipients.length} مستند في ملف Word واحد ✓`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء تصدير Word';
        setExportErrorBanner(`تعذر تصدير Word: ${msg}`);
        onNotify(`تعذر تصدير Word: ${msg}`);
      } finally {
        setTimeout(() => {
          setBatchProgress(null);
          setBatchBusyLabel('');
        }, 1200);
      }
      return;
    }

    const items = collectBatchCardItems();
    if (items.length === 0) {
      onNotify('جارٍ تحضير البطاقات، أعد المحاولة بعد لحظة');
      return;
    }

    onProgress(5, `جاري التصدير... 5%`);

    try {
      if (mode === 'single-pdf') {
        const fname = `دفعة-${activeTemplate.kind === 'statement' ? 'إفادات' : 'شهادات'}-${items.length}.pdf`;
        await exportBatchSinglePdf(
          items.map((i) => i.el),
          fname,
          onProgress
        );
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تصدير ملف PDF مضغوط يحتوي على ${items.length} صفحة ✓`);
      } else if (mode === 'single-html') {
        const fname = `ملف-واحد-${activeTemplate.kind === 'statement' ? 'إفادات' : 'شهادات'}-${items.length}.html`;
        await exportBatchStandaloneHtml(
          items.map((i) => ({ el: i.el, recipient: i.recipient })),
          fname,
          activeTemplate.name,
          onProgress
        );
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تصدير ملف HTML واحد يعمل مباشرة يحتوي على ${items.length} صفحة ✓`);
      } else if (mode === 'zip-pdfs') {
        const fname = `${activeTemplate.kind === 'statement' ? 'إفادات' : 'شهادات'}-${items.length}-ZIP.zip`;
        await exportBatchZipPdfs(items, fname, onProgress);
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تنزيل ملف ZIP يضم ${items.length} PDF بأسماء المستلمين ✓`);
      } else if (mode === 'zip-pngs') {
        const fname = `صور-عالية-الدقة-${activeTemplate.kind === 'statement' ? 'إفادات' : 'شهادات'}-${items.length}.zip`;
        await exportBatchPngsZip(items, fname, onProgress);
        markStepCompleted(5);
        setLastExportSummary({ mode, label: fname });
        onNotify(`تم تنزيل ${items.length} صورة PNG عالية الجودة ✓`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء إنشاء الملف الجماعي';
      setExportErrorBanner(`حدث خطأ أثناء التصدير: ${msg}`);
      onNotify(`حدث خطأ أثناء التصدير: ${msg}`);
    } finally {
      setTimeout(() => {
        setBatchProgress(null);
        setBatchBusyLabel('');
      }, 1200);
    }
  };

  const handlePrintLandscapeBatch = () => {
    if (!ensureQualityGatePassed()) return;
    document.body.classList.add('print-landscape-certs');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('print-landscape-certs');
      }, 600);
    }, 80);
  };

  const activeCardElements =
    editThisCardOnly && currentRecipient.perCardElementsOverride
      ? currentRecipient.perCardElementsOverride
      : canvasElements;

  return (
    <div dir="rtl" className="space-y-4">
      {/* Modals */}
      <CertificateElementModal
        isOpen={modalOpen}
        draft={modalDraft}
        template={activeTemplate}
        isStatement={activeTemplate.kind === 'statement'}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveModalDraft}
        onDelete={handleDeleteFromModal}
        onDuplicate={handleDuplicateFromModal}
      />

      <ImportLogosModal
        open={importLogosModalOpen}
        currentLogos={importedLogos}
        onClose={() => setImportLogosModalOpen(false)}
        onLogosSaved={(next) => setImportedLogos(next)}
        onNotify={onNotify}
      />

      <AttachmentsManagerModal
        open={attachmentsModalOpen}
        onClose={() => setAttachmentsModalOpen(false)}
        onNotify={onNotify}
      />

      <SmartImageEnhancerModal
        open={enhancerState.open}
        target={enhancerState.target}
        onClose={() => setEnhancerState((p) => ({ ...p, open: false }))}
        onSaveEnhanced={(enhanced, orig) => {
          enhancerState.onSave?.(enhanced, orig);
          setEnhancerState((p) => ({ ...p, open: false }));
          onNotify('✨ تم حفظ النسخة المحسنة من الصورة محلياً بنجاح ✓');
        }}
        onRestoreOriginal={(orig) => {
          enhancerState.onRestore?.(orig);
          setEnhancerState((p) => ({ ...p, open: false }));
          onNotify('تمت استعادة الصورة الأصلية ✓');
        }}
      />

      <TemplateCreatorModal
        isOpen={templateCreatorOpen}
        existingTemplates={allCombinedTemplates}
        onClose={() => setTemplateCreatorOpen(false)}
        onCreateTemplate={(created) => {
          const next = [created, ...customTemplates];
          setCustomTemplates(next);
          saveCustomCertTemplates(next);
          handleSelectTemplate(created);
          onNotify(`✨ تمت إضافة القالب "${created.name}" وفتحه للتعديل بنجاح ✓`);
        }}
      />

      {/* Preview First 3 Recipients Modal */}
      {showFirst3PreviewModal && (
        <div
          dir="rtl"
          onClick={() => setShowFirst3PreviewModal(false)}
          className="fixed inset-0 z-[95] bg-black/60 flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[920px] bg-white rounded-2xl shadow-2xl border border-[#CBD5E1] overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <span className="font-bold text-sm text-[#0F172A]">
                👁️ معاينة أول {Math.min(3, recipients.length)} أشخاص على القالب النشط
              </span>
              <button
                type="button"
                onClick={() => setShowFirst3PreviewModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#E2E8F0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-5 bg-[#F1F5F9]">
              {recipients.slice(0, 3).map((rec, i) => (
                <div key={rec.id} className="space-y-1">
                  <div className="text-xs font-bold text-[#1A237E]">
                    #{i + 1} — {rec.fullName || '[بدون اسم]'} ({rec.serial})
                  </div>
                  <div className="overflow-x-auto bg-white p-2 rounded-xl border border-[#CBD5E1]">
                    <div
                      style={{
                        width: `${1123 * 0.56}px`,
                        height: `${794 * 0.56}px`,
                        position: 'relative',
                      }}
                    >
                      <div
                        style={{
                          width: '1123px',
                          height: '794px',
                          transform: 'scale(0.56)',
                          transformOrigin: 'top right',
                        }}
                      >
                        <OfficialCertificateCanvas
                          template={activeTemplate}
                          recipient={rec}
                          elements={rec.perCardElementsOverride || canvasElements}
                          selectedElementId={null}
                          interactive={false}
                          showQrOnCard={showQrOnCard}
                          customSignatureImageUrl={customSignatureUrl}
                          customStampImageUrl={customStampUrl}
                          importedRightLogoUrl={importedLogos.rightLogoDataUrl}
                          importedLeftLogoUrl={importedLogos.leftLogoDataUrl}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Upload Inputs */}
      <input
        ref={anyFileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.docx,.pdf,.txt,.md"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportAnyFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={rightLogoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadImageFile(f, (url) => updateTemplateField({ rightLogoDataUrl: url }));
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={leftLogoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadImageFile(f, (url) => updateTemplateField({ leftLogoDataUrl: url }));
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={signatureInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadImageFile(f, setCustomSignatureUrl);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={stampInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadImageFile(f, setCustomStampUrl);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={(node) => {
          elementImageInputRef.current.elRef = node;
        }}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            const k = elementImageInputRef.current.kind;
            handleUploadImageFile(f, (url) => handleAddElement(k, url));
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Resume Saved Snapshot Notification */}
      {showResumeBanner && savedSnap && (
        <div className="no-print bg-[#EFF6FF] border border-[#93C5FD] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#1E3A8A]">
            💾 لديك جلسة عمل محفوظة تلقائياً ({savedSnap.savedAt}) — القالب: «{savedSnap.template.name}» ({savedSnap.recipients.length} مستلم)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTemplate(savedSnap.template);
                setCanvasElements(savedSnap.elements);
                setRecipients(savedSnap.recipients);
                setWorkflowStep(savedSnap.step);
                setCompletedSteps(savedSnap.completedSteps);
                setShowQrOnCard(savedSnap.showQrOnCard);
                setCustomSignatureUrl(savedSnap.customSignatureUrl);
                setCustomStampUrl(savedSnap.customStampUrl);
                setShowResumeBanner(false);
                onNotify('تمت استعادة آخر جلسة محفوظة بنجاح ✓');
              }}
              className={`px-3 py-1 bg-[#2563EB] text-white font-bold cursor-pointer ${buttonRadiusClass}`}
            >
              استعادة الجلسة المحفوظة
            </button>
            <button
              type="button"
              onClick={() => setShowResumeBanner(false)}
              className="px-2 py-1 text-[#475569] font-bold hover:underline cursor-pointer"
            >
              متابعة جلسة جديدة
            </button>
          </div>
        </div>
      )}

      {/* TOP 5-STEP INTERACTIVE WORKFLOW BAR */}
      <section className="no-print bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#0F172A] flex items-center gap-2 m-0">
              <Award className="w-5 h-5 text-[#D97706]" />
              <span>استوديو الشهادات والإفادات الجماعية التفاعلي</span>
            </h2>
            <p className="text-[11px] text-[#64748B] m-0">
              اضغط ضغطة واحدة على أي نص أو شعار أو ختم أو توقيع للتعديل، أو اسحبه بالإصبع والماوس لتغيير مكانه مع مسطرة محاذاة ذكية
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setImportLogosModalOpen(true)}
              className={`min-h-[34px] px-3 bg-[#1E3A8A] hover:bg-[#172554] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm ${buttonRadiusClass}`}
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#FDE68A]" />
              <span>🖼️ استيراد شعارات</span>
            </button>

            <button
              type="button"
              onClick={() => setAttachmentsModalOpen(true)}
              className={`min-h-[34px] px-3 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm ${buttonRadiusClass}`}
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>📎 المرفقات</span>
            </button>

            <button
              type="button"
              onClick={() => handleRunBatchExport('single-pdf')}
              className={`min-h-[34px] px-3 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm ${buttonRadiusClass}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>📄 تصدير الـ {recipients.length} شهادة PDF ({recipients.length} صفحة)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintLandscapeBatch}
              className={`min-h-[34px] px-3 bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm ${buttonRadiusClass}`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>🖨️ طباعة الـ {recipients.length} صفحة PDF</span>
            </button>

            <button
              type="button"
              onClick={() => handleRunBatchExport('single-html')}
              className={`min-h-[34px] px-3 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm ${buttonRadiusClass}`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>🌐 ملف واحد يعمل مباشرة (.html)</span>
            </button>

            <div
              className={`px-3 py-1.5 font-bold border inline-flex items-center gap-1.5 ${buttonRadiusClass}`}
              style={{
                backgroundColor: validation.missingCount === 0 ? '#ECFDF5' : '#FFFBEB',
                borderColor: validation.missingCount === 0 ? '#A7F3D0' : '#FDE68A',
                color: validation.missingCount === 0 ? '#065F46' : '#92400E',
              }}
            >
              {validation.missingCount === 0 ? (
                <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
              )}
              <span>{validation.summaryBadge}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                saveCertWorkflowSnapshot({
                  savedAt: new Date().toLocaleTimeString('ar-EG', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  step: workflowStep,
                  template: activeTemplate,
                  elements: canvasElements,
                  recipients,
                  completedSteps,
                  showQrOnCard,
                  customSignatureUrl,
                  customStampUrl,
                });
                onNotify('💾 تم حفظ كامل التقدم بنجاح — يمكنك العودة والمتابعة في أي وقت');
              }}
              className={`min-h-[34px] px-3 bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
            >
              <Save className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>حفظ والمتابعة لاحقاً</span>
            </button>
          </div>
        </div>

        {(batchProgress || batchBusyLabel) && (
          <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span>⏳ {batchProgress?.label || batchBusyLabel}</span>
              <span>{batchProgress ? `${batchProgress.percent}%` : ''}</span>
            </div>
            {batchProgress && (
              <div className="w-full h-2 rounded-full bg-[#DBEAFE] overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] transition-all duration-150"
                  style={{ width: `${batchProgress.percent}%` }}
                />
              </div>
            )}
          </div>
        )}

        {exportErrorBanner && (
          <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-bold text-xs flex items-center justify-between gap-2">
            <span>⚠️ {exportErrorBanner}</span>
            <button
              type="button"
              onClick={() => setExportErrorBanner('')}
              className="px-2 py-0.5 rounded bg-white border border-[#FECACA] cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* 5 Stepper Pills with Color Statuses + Prev/Next */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
          <div className="flex flex-wrap items-center gap-1.5">
            {WORKFLOW_STEPS.map((st) => {
              const isCurrent = workflowStep === st.id;
              const isDone = completedSteps.includes(st.id) && !isCurrent;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => goToStep(st.id)}
                  className={`min-h-[36px] px-3 text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: isCurrent
                      ? '#2563EB'
                      : isDone
                        ? '#ECFDF5'
                        : '#F1F5F9',
                    borderColor: isCurrent
                      ? '#1D4ED8'
                      : isDone
                        ? '#34D399'
                        : '#CBD5E1',
                    color: isCurrent
                      ? '#FFFFFF'
                      : isDone
                        ? '#065F46'
                        : '#475569',
                  }}
                >
                  <span>{st.title}</span>
                  {isDone && <span>✅</span>}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              disabled={workflowStep === 1}
              onClick={() => goToStep((workflowStep - 1) as CertWorkflowStep)}
              className={`min-h-[34px] px-3 border border-[#CBD5E1] bg-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${buttonRadiusClass}`}
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>السابق</span>
            </button>
            <button
              type="button"
              disabled={workflowStep === 5}
              onClick={() => {
                markStepCompleted(workflowStep);
                goToStep((workflowStep + 1) as CertWorkflowStep);
              }}
              className={`min-h-[34px] px-3 bg-[#1A237E] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${buttonRadiusClass}`}
            >
              <span>التالي</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ==================== STEP 1: TEMPLATE SELECTION, PREVIEW, FULL EDITOR & CREATE ==================== */}
      {workflowStep === 1 && (
        <section className="no-print space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `الكل (${allCombinedTemplates.length})`],
                    ['statement', `إفادات (${STATEMENT_TEMPLATES_LIST.length})`],
                    ['certificate', `شهادات (${CERTIFICATE_TEMPLATES_LIST.length})`],
                    ['favorite', `المفضلة ⭐ (${favoriteIds.length})`],
                    ['custom', `قوالبي (${customTemplates.length})`],
                  ] as const
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemplateFilter(key)}
                    className={`min-h-[34px] px-3 font-bold cursor-pointer ${buttonRadiusClass}`}
                    style={{
                      backgroundColor: templateFilter === key ? '#1A237E' : '#F1F5F9',
                      color: templateFilter === key ? '#FFFFFF' : '#334155',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute right-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="ابحث عن قالب..."
                    className={`min-h-[34px] pr-8 pl-3 border border-[#CBD5E1] bg-[#F8FAFC] ${buttonRadiusClass}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateCreatorOpen(true)}
                  className={`min-h-[36px] px-3.5 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                >
                  <Plus className="w-4 h-4" />
                  <span>+ إضافة قالب جديد</span>
                </button>
              </div>
            </div>

            {/* Thumbnail Grid of Templates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
              {filteredTemplates.map((tpl) => {
                const isSelected = activeTemplate.id === tpl.id;
                const isFav = favoriteIds.includes(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    onClick={() => setPreviewedTemplateCard(tpl)}
                    className={`group border rounded-xl p-2.5 space-y-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#93C5FD]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#93C5FD] hover:bg-white'
                    }`}
                  >
                    {/* Mini Visual Certificate Thumbnail */}
                    <div
                      className="relative h-28 rounded-lg bg-white overflow-hidden flex flex-col items-center justify-center p-2 text-center"
                      style={{
                        border: `3px solid ${tpl.style.innerBorderColor}`,
                      }}
                    >
                      {tpl.style.showCornerTriangles && (
                        <div
                          className="absolute top-0 right-0 w-6 h-6"
                          style={{
                            background: `linear-gradient(225deg, ${tpl.style.accentColor} 50%, transparent 50%)`,
                          }}
                        />
                      )}
                      <div
                        className="text-xs font-black truncate max-w-full"
                        style={{ color: tpl.style.titleColor }}
                      >
                        {tpl.headerTitle}
                      </div>
                      <div className="text-[9.5px] text-[#64748B] line-clamp-2 mt-1">
                        {tpl.introLine}
                      </div>
                      {tpl.isDefaultOfficial && (
                        <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[9px] font-bold">
                          الافتراضي الرسمي للبحيرة
                        </span>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A] truncate">
                          {tpl.name}
                        </div>
                        <div className="text-[10.5px] text-[#64748B] truncate">
                          {tpl.kind === 'statement' ? 'إفادة' : 'شهادة'} ·{' '}
                          {tpl.description || tpl.rightEntityTitle}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavoriteTemplate(tpl.id);
                        }}
                        className="p-1 rounded hover:bg-[#FEF3C7] cursor-pointer"
                        title="إضافة للمفضلة"
                      >
                        <Star
                          className="w-4 h-4"
                          fill={isFav ? '#F59E0B' : 'none'}
                          color={isFav ? '#F59E0B' : '#94A3B8'}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected / Previewed Template Action Card */}
          {(() => {
            const targetTpl = previewedTemplateCard || activeTemplate;
            return (
              <div className="bg-white border border-[#BFDBFE] rounded-xl shadow-sm p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-[#1A237E]">
                      القالب المحدد: {targetTpl.name}
                    </div>
                    <p className="text-[11px] text-[#64748B] m-0">
                      {targetTpl.description || targetTpl.introLine}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectTemplate(targetTpl, true)}
                      className={`min-h-[38px] px-4 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>استخدام هذا القالب والمتابعة ← البيانات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectTemplate(targetTpl, false);
                        setTemplateEditorOpen((p) => !p);
                      }}
                      className={`min-h-[38px] px-3.5 bg-[#EFF6FF] border border-[#93C5FD] text-[#1E3A8A] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                    >
                      <Wrench className="w-4 h-4" />
                      <span>✏️ تعديل القالب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const clone: CertificateTemplateDef = {
                          ...targetTpl,
                          id: `custom-copy-${Date.now()}`,
                          name: `${targetTpl.name} (نسخة)`,
                          isDefaultOfficial: false,
                          isCustomSaved: true,
                        };
                        const next = [clone, ...customTemplates];
                        setCustomTemplates(next);
                        saveCustomCertTemplates(next);
                        handleSelectTemplate(clone, false);
                        onNotify(`تم نسخ القالب "${clone.name}" ✓`);
                      }}
                      className={`min-h-[38px] px-3 bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>📋 نسخ القالب</span>
                    </button>
                  </div>
                </div>

                {/* Full Template Editor Drawer */}
                {templateEditorOpen && (
                  <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#1A237E]">
                          إعدادات ونصوص وشعارات القالب:
                        </span>
                        <button
                          type="button"
                          onClick={handleSmartImproveTemplateText}
                          className={`px-2.5 py-1 bg-[#7C3AED] text-white font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>تنقيح ذكي</span>
                        </button>
                      </div>

                      {/* Real Logo / Signature / Stamp Uploads + Smart Image Enhancement */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setImportLogosModalOpen(true)}
                          className={`col-span-2 min-h-[38px] px-3 bg-[#1E3A8A] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                        >
                          <ImagePlus className="w-4 h-4 text-[#FDE68A]" />
                          <span>🖼️ استيراد الشعارات الرسمية (يمين + يسار)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => rightLogoInputRef.current?.click()}
                          className={`min-h-[36px] px-2.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>رفع/تغيير الشعار الأيمن</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => leftLogoInputRef.current?.click()}
                          className={`min-h-[36px] px-2.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>رفع/تغيير الشعار الأيسر</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => signatureInputRef.current?.click()}
                          className={`min-h-[36px] px-2.5 bg-[#F8FAFC] border border-[#CBD5E1] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                        >
                          <PenTool className="w-3.5 h-3.5 text-[#7C3AED]" />
                          <span>رفع صورة التوقيع</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => stampInputRef.current?.click()}
                          className={`min-h-[36px] px-2.5 bg-[#F8FAFC] border border-[#CBD5E1] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                        >
                          <Stamp className="w-3.5 h-3.5 text-[#DC2626]" />
                          <span>رفع صورة الختم</span>
                        </button>
                        {activeTemplate.backgroundImageDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setEnhancerState({
                                open: true,
                                target: {
                                  label: `صورة قالب: ${activeTemplate.name}`,
                                  currentDataUrl: activeTemplate.backgroundImageDataUrl || '',
                                  originalDataUrl: savedOriginalBgUrl || activeTemplate.backgroundImageDataUrl,
                                },
                                onSave: (enhanced, orig) => {
                                  if (!savedOriginalBgUrl) setSavedOriginalBgUrl(orig);
                                  updateTemplateField({ backgroundImageDataUrl: enhanced });
                                },
                                onRestore: (orig) => {
                                  updateTemplateField({ backgroundImageDataUrl: orig });
                                },
                              })
                            }
                            className={`col-span-2 min-h-[36px] px-3 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>✨ تحسين ذكي لصورة القالب / الخلفية</span>
                          </button>
                        )}
                      </div>

                      {/* Colors & Borders Controls */}
                      <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-3 gap-2">
                        <label className="font-bold flex flex-col gap-1">
                          <span>لون الإطار:</span>
                          <input
                            type="color"
                            value={activeTemplate.style.innerBorderColor}
                            onChange={(e) =>
                              updateTemplateField({
                                style: {
                                  ...activeTemplate.style,
                                  innerBorderColor: e.target.value,
                                  titleColor: e.target.value,
                                },
                              })
                            }
                            className="w-full h-8 rounded border cursor-pointer"
                          />
                        </label>
                        <label className="font-bold flex flex-col gap-1">
                          <span>لون النص الأساسي:</span>
                          <input
                            type="color"
                            value={activeTemplate.style.bodyTextColor}
                            onChange={(e) =>
                              updateTemplateField({
                                style: {
                                  ...activeTemplate.style,
                                  bodyTextColor: e.target.value,
                                },
                              })
                            }
                            className="w-full h-8 rounded border cursor-pointer"
                          />
                        </label>
                        <label className="font-bold flex flex-col gap-1">
                          <span>لون الخلفية:</span>
                          <input
                            type="color"
                            value={activeTemplate.backgroundColor || '#FFFFFF'}
                            onChange={(e) =>
                              updateTemplateField({ backgroundColor: e.target.value })
                            }
                            className="w-full h-8 rounded border cursor-pointer"
                          />
                        </label>
                      </div>

                      {/* Core Text Fields */}
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={activeTemplate.headerTitle}
                          onChange={(e) =>
                            updateTemplateField({ headerTitle: e.target.value })
                          }
                          placeholder="عنوان القالب..."
                          className="w-full min-h-[34px] px-2.5 border border-[#CBD5E1] rounded-lg font-bold"
                        />
                        <textarea
                          rows={2}
                          value={activeTemplate.introLine}
                          onChange={(e) =>
                            updateTemplateField({ introLine: e.target.value })
                          }
                          placeholder="الجملة الافتتاحية..."
                          className="w-full p-2 border border-[#CBD5E1] rounded-lg"
                        />
                        <input
                          type="text"
                          value={activeTemplate.bodyParagraphBeforeName}
                          onChange={(e) =>
                            updateTemplateField({
                              bodyParagraphBeforeName: e.target.value,
                            })
                          }
                          placeholder="نص جهة العمل..."
                          className="w-full min-h-[34px] px-2.5 border border-[#CBD5E1] rounded-lg"
                        />
                        <textarea
                          rows={3}
                          value={activeTemplate.bodyParagraphAfterRole}
                          onChange={(e) =>
                            updateTemplateField({
                              bodyParagraphAfterRole: e.target.value,
                            })
                          }
                          placeholder="فقرة التعاون..."
                          className="w-full p-2 border border-[#CBD5E1] rounded-lg"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={activeTemplate.signerTitle}
                            onChange={(e) =>
                              updateTemplateField({ signerTitle: e.target.value })
                            }
                            placeholder="مسمى الموقّع"
                            className="min-h-[34px] px-2 border border-[#CBD5E1] rounded-lg"
                          />
                          <input
                            type="text"
                            value={activeTemplate.signerName}
                            onChange={(e) =>
                              updateTemplateField({ signerName: e.target.value })
                            }
                            placeholder="اسم الموقّع"
                            className="min-h-[34px] px-2 border border-[#CBD5E1] rounded-lg"
                          />
                        </div>
                      </div>

                      {/* Save Options */}
                      <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
                        <label className="flex items-center gap-2 font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={applyTplEditsToOldBatches}
                            onChange={(e) =>
                              setApplyTplEditsToOldBatches(e.target.checked)
                            }
                            className="accent-[#1A237E]"
                          />
                          <span>تطبيق تعديلات القالب على الشهادات المحفوظة مسبقاً</span>
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={saveTemplateName}
                            onChange={(e) => setSaveTemplateName(e.target.value)}
                            placeholder="اسم القالب عند الحفظ كجديد..."
                            className="flex-1 min-h-[34px] px-2.5 border border-[#CBD5E1] bg-white rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={handleSaveModifiedTemplateAsNew}
                            className="min-h-[34px] px-3 bg-[#1A237E] text-white font-bold rounded-lg cursor-pointer"
                          >
                            حفظ كقالب جديد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmOverwriteTpl(true)}
                            className="min-h-[34px] px-3 bg-[#059669] text-white font-bold rounded-lg cursor-pointer"
                          >
                            حفظ على نفس القالب
                          </button>
                          <button
                            type="button"
                            onClick={handleRestoreOriginalTemplate}
                            className="min-h-[34px] px-3 bg-white border border-[#CBD5E1] text-[#0F172A] font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>استعادة الأصل</span>
                          </button>
                        </div>

                        {confirmOverwriteTpl && (
                          <div className="p-2 rounded-lg bg-[#FFFBEB] border border-[#F59E0B] flex items-center justify-between gap-2">
                            <span className="font-bold text-[#92400E]">
                              تأكيد حفظ التعديلات على القالب الحالي؟
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={handleOverwriteSameTemplate}
                                className="px-2.5 py-1 bg-[#059669] text-white rounded font-bold cursor-pointer"
                              >
                                نعم، حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmOverwriteTpl(false)}
                                className="px-2.5 py-1 bg-white border rounded font-bold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Live Test-Name Preview */}
                    <div className="space-y-2">
                      <div className="font-bold text-[#0F172A] flex items-center justify-between">
                        <span>👁️ معاينة على اسم تجريبي (اضغط على أي بند لتعديله مباشرة):</span>
                      </div>
                      <div className="overflow-x-auto bg-[#F1F5F9] p-2 rounded-xl border border-[#CBD5E1]">
                        <div
                          style={{
                            width: `${1123 * 0.45}px`,
                            height: `${794 * 0.45}px`,
                            position: 'relative',
                          }}
                        >
                          <div
                            style={{
                              width: '1123px',
                              height: '794px',
                              transform: 'scale(0.45)',
                              transformOrigin: 'top right',
                            }}
                          >
                            <OfficialCertificateCanvas
                              template={activeTemplate}
                              recipient={currentRecipient}
                              elements={activeCardElements}
                              selectedElementId={selectedElementId}
                              selectedTarget={selectedTarget}
                              interactive={true}
                              showQrOnCard={showQrOnCard}
                              customSignatureImageUrl={customSignatureUrl}
                              customStampImageUrl={customStampUrl}
                              importedRightLogoUrl={importedLogos.rightLogoDataUrl}
                              importedLeftLogoUrl={importedLogos.leftLogoDataUrl}
                              onSelectElement={setSelectedElementId}
                              onSelectTarget={setSelectedTarget}
                              onUpdateElement={handleUpdateElement}
                              onUpdateCoreBlock={handleUpdateCoreBlock}
                              onOpenCoreModal={handleOpenCoreModal}
                              onOpenFreeModal={handleOpenFreeModal}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* ==================== STEP 2: UNIFIED DATA IMPORT & 6-COLUMN TABLE ==================== */}
      {workflowStep === 2 && (
        <section className="no-print bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
            <div>
              <h3 className="font-bold text-sm text-[#0F172A] m-0">
                📥 الخطوة 2: إرفاق الأسماء والبيانات ({recipients.length} مستلم)
              </h3>
              <p className="text-[11px] text-[#64748B] m-0">
                استورد ملفاً (.xlsx / .csv / .docx / .pdf / .txt) أو الصق نصاً أو عدّل في الجدول مباشرة
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFirst3PreviewModal(true)}
                className={`min-h-[36px] px-3 bg-[#EFF6FF] border border-[#93C5FD] text-[#1E3A8A] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              >
                <Eye className="w-4 h-4" />
                <span>👁️ معاينة أول 3 أشخاص على القالب</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  markStepCompleted(2);
                  goToStep(3);
                }}
                className={`min-h-[36px] px-4 bg-[#059669] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              >
                <span>التالي ← توليد الشهادات</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3 Import Switch Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['file', '📂 استيراد ملف (Excel / Word / PDF / TXT)'],
                ['paste', '📋 لصق قائمة أسماء (واتساب / Word)'],
                ['manual', '✍️ مراجعة وتعديل الجدول يدوياً'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => setImportMethodTab(m)}
                className={`min-h-[38px] px-2.5 font-bold border cursor-pointer ${buttonRadiusClass}`}
                style={{
                  backgroundColor: importMethodTab === m ? '#EFF6FF' : '#F8FAFC',
                  borderColor: importMethodTab === m ? '#2563EB' : '#CBD5E1',
                  color: importMethodTab === m ? '#1E3A8A' : '#334155',
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          {importMethodTab === 'file' && (
            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[#065F46] text-sm">
                  استيراد كشف 40+ اسم بضغطة واحدة
                </div>
                <p className="text-[11px] text-[#047857] m-0">
                  الصيغ المدعومة: Excel (.xlsx / .csv)، Word (.docx)، PDF، ملفات نصية (.txt)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => anyFileInputRef.current?.click()}
                  className={`min-h-[38px] px-4 bg-[#059669] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                >
                  <Upload className="w-4 h-4" />
                  <span>📥 استيراد كشف / ملف بيانات</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSampleExcel}
                  className={`min-h-[38px] px-3 bg-white border border-[#10B981] text-[#065F46] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>تحميل نموذج Excel</span>
                </button>
              </div>
            </div>
          )}

          {importMethodTab === 'paste' && (
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
              <div className="font-bold text-[#1E3A8A]">
                الصق الأسماء والبيانات (كل شخص في سطر — مفصولة بشرطة أو فاصلة أو تاب):
              </div>
              <textarea
                rows={4}
                value={smartPasteText}
                onChange={(e) => setSmartPasteText(e.target.value)}
                placeholder={`مثال:\nمازن كرم عطيه زكي - أخصائية تخاطب - امتياز - 1/2/2024 - 01000000001\nأسامة حسن علي الصماد - المدير الفني الإداري للمركز - امتياز - 1/10/2022 - 00201069579757`}
                className="w-full p-2.5 bg-white border border-[#93C5FD] rounded-xl"
              />
              <button
                type="button"
                onClick={handleParseSmartPaste}
                className={`min-h-[36px] px-4 bg-[#2563EB] text-white font-bold cursor-pointer ${buttonRadiusClass}`}
              >
                تحليل الأسماء وتعبئة الجدول تلقائياً
              </button>
            </div>
          )}

          {/* Batch Smart Tools */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setRecipients((prev) => [
                  ...prev,
                  validateRecipientRow({
                    id: `rec-${Date.now()}`,
                    serial: `CERT-2026-${String(prev.length + 1).padStart(3, '0')}`,
                    titlePrefix: '',
                    fullName: '',
                    roleOrCourse: 'أخصائي تأهيل',
                    branch: 'الابعادية',
                    grade: '',
                    dateStr: unifiedDateValue,
                    phone: '',
                    notes: '',
                    status: 'incomplete',
                    issues: ['الاسم ناقص'],
                  }),
                ])
              }
              className={`px-3 py-1.5 bg-[#2563EB] text-white font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة شخص</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const base = recipients.length;
                const added = Array.from({ length: 10 }).map((_, idx) =>
                  validateRecipientRow({
                    id: `rec-10-${Date.now()}-${idx}`,
                    serial: `CERT-2026-${String(base + idx + 1).padStart(3, '0')}`,
                    titlePrefix: '',
                    fullName: `متدرب تأهيلي رقم ${base + idx + 1}`,
                    roleOrCourse: 'برنامج التأهيل والتخاطب',
                    branch: 'الابعادية',
                    grade: '',
                    dateStr: unifiedDateValue,
                    phone: '',
                    notes: '',
                    status: 'valid',
                    issues: [],
                  })
                );
                setRecipients((prev) => [...prev, ...added]);
                onNotify('تمت إضافة 10 صفوف بنجاح ✓');
              }}
              className={`px-3 py-1.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold cursor-pointer ${buttonRadiusClass}`}
            >
              + إضافة 10 صفوف
            </button>
            <button
              type="button"
              onClick={() => {
                setRecipients(smartFixRecipientNames(recipients));
                onNotify('تم تصحيح وتنقيح الأسماء عربياً ✓');
              }}
              className={`px-3 py-1.5 bg-[#F5F3FF] border border-[#DDD6FE] text-[#5B21B6] font-bold cursor-pointer ${buttonRadiusClass}`}
            >
              تصحيح أسماء ذكي
            </button>
            <button
              type="button"
              onClick={() => {
                const res = smartAutoFixBatch(recipients, unifiedDateValue);
                setRecipients(res.rows);
                onNotify(
                  `🛠️ تم إصلاح ${res.fixedCount} صف تلقائياً` +
                    (res.duplicateCount > 0
                      ? ` — تم رصد ${res.duplicateCount} اسم مكرر في عمود الملاحظات`
                      : ' ✓')
                );
              }}
              className={`px-3 py-1.5 bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] font-bold cursor-pointer ${buttonRadiusClass}`}
            >
              🛠️ إصلاح تلقائي لكل الأخطاء
            </button>
            <button
              type="button"
              onClick={() => {
                setRecipients(assignBatchSerials(recipients));
                onNotify('تم ترقيم الشهادات تسلسلياً CERT-2026-001... ✓');
              }}
              className={`px-3 py-1.5 bg-[#F8FAFC] border border-[#CBD5E1] font-bold cursor-pointer ${buttonRadiusClass}`}
            >
              توليد رقم تسلسلي
            </button>
            <button
              type="button"
              onClick={() => {
                setShowQrOnCard(true);
                onNotify('تم تفعيل QR Code لكل شهادة ✓');
              }}
              className={`px-3 py-1.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>توليد QR</span>
            </button>
            <div className="inline-flex items-center gap-1 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-2 py-1">
              <input
                type="text"
                value={unifiedDateValue}
                onChange={(e) => setUnifiedDateValue(e.target.value)}
                className="w-24 bg-white border border-[#E2E8F0] rounded px-1.5 py-0.5 text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  setRecipients(unifyBatchDates(recipients, unifiedDateValue));
                  onNotify(`تم توحيد التاريخ (${unifiedDateValue}) لجميع الصفوف ✓`);
                }}
                className="text-[#1E3A8A] font-bold hover:underline cursor-pointer"
              >
                📅 توليد تاريخ واحد للكل
              </button>
            </div>
          </div>

          {/* Interactive 6+1 Column Editable Data Table (with Title Prefix beside Name) */}
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-right border-collapse min-w-[920px]">
              <thead className="bg-[#F8FAFC] text-[#1E3A8A] border-b border-[#E2E8F0]">
                <tr>
                  <th className="p-2 w-10">#</th>
                  <th className="p-2 w-32">اللقب (د/ أ/ م)</th>
                  <th className="p-2">الاسم الكامل *</th>
                  <th className="p-2">الوظيفة / الدورة</th>
                  <th className="p-2 w-36">الفرع (مركز شباب)</th>
                  <th className="p-2 w-24">التقدير</th>
                  <th className="p-2 w-36">التاريخ *</th>
                  <th className="p-2 w-32">رقم الشهادة</th>
                  <th className="p-2">ملاحظات / هاتف</th>
                  <th className="p-2 w-16 text-center">الحالة</th>
                  <th className="p-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={`border-b border-[#E2E8F0] ${
                      row.status === 'incomplete'
                        ? 'bg-[#FFFBEB]'
                        : idx === safeIndex
                          ? 'bg-[#EFF6FF]/60'
                          : 'bg-white'
                    }`}
                  >
                    <td className="p-1.5 font-bold text-[#64748B]">{idx + 1}</td>
                    <td className="p-1.5">
                      <select
                        value={
                          ['', 'د /', 'أ /', 'م /', 'م. /', 'أستاذ /', 'أستاذة /', 'السيد /'].includes(
                            row.titlePrefix || ''
                          )
                            ? row.titlePrefix || ''
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') return;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, titlePrefix: val } : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-1.5 border border-[#CBD5E1] rounded bg-white font-bold text-[#1E3A8A]"
                      >
                        <option value="">بدون لقب</option>
                        <option value="د /">د /</option>
                        <option value="أ /">أ /</option>
                        <option value="م /">م /</option>
                        <option value="م. /">م. /</option>
                        <option value="أستاذ /">أستاذ /</option>
                        <option value="أستاذة /">أستاذة /</option>
                        <option value="السيد /">السيد /</option>
                      </select>
                      <input
                        type="text"
                        value={row.titlePrefix || ''}
                        placeholder="أو لقب مخصص..."
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, titlePrefix: val } : r
                            )
                          );
                        }}
                        className="w-full mt-1 min-h-[24px] px-1.5 border border-[#E2E8F0] rounded bg-[#F8FAFC] text-[10.5px]"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.fullName}
                        placeholder="الاسم الكامل..."
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? validateRecipientRow({ ...r, fullName: val })
                                : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white font-bold"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.roleOrCourse}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? validateRecipientRow({ ...r, roleOrCourse: val })
                                : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.branch || ''}
                        placeholder="اسم الفرع..."
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, branch: val } : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.grade}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, grade: val } : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.dateStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? validateRecipientRow({ ...r, dateStr: val })
                                : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        dir="ltr"
                        value={row.serial}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, serial: val } : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white text-right"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.notes || ''}
                        placeholder="ملاحظات..."
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipients((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, notes: val } : r
                            )
                          );
                        }}
                        className="w-full min-h-[30px] px-2 border border-[#CBD5E1] rounded bg-white"
                      />
                    </td>
                    <td className="p-1.5 text-center font-bold">
                      {row.status === 'valid' ? '✅' : `⚠️`}
                    </td>
                    <td className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRecipients((prev) => prev.filter((r) => r.id !== row.id))
                        }
                        className="text-[#DC2626] p-1 cursor-pointer"
                        title="حذف صف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== STEP 3: SMART GENERATION + PROGRESS + SMART SUGGESTIONS ==================== */}
      {workflowStep === 3 && (
        <section className="no-print bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
            <div>
              <h3 className="font-bold text-base text-[#0F172A] m-0">
                ✨ الخطوة 3: التوليد الجماعي والتنسيق الذكي
              </h3>
              <p className="text-[11.5px] text-[#64748B] m-0">
                القالب المختار: <strong>{activeTemplate.name}</strong> · عدد الأشخاص:{' '}
                <strong>{recipients.length}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunGenerationWithProgress}
              className={`min-h-[44px] px-6 bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold inline-flex items-center gap-2 shadow cursor-pointer ${buttonRadiusClass}`}
            >
              <Sparkles className="w-5 h-5" />
              <span>✨ توليد {recipients.length} شهادة / إفادة الآن</span>
            </button>
          </div>

          {/* Animated Progress Indicator */}
          {generationProgress && (
            <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] space-y-2">
              <div className="flex items-center justify-between font-bold text-[#1E3A8A]">
                <span>
                  ⏳ جاري توليد {generationProgress.done} من {generationProgress.total}...
                </span>
                <span>
                  {Math.round((generationProgress.done / generationProgress.total) * 100)}%
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-[#DBEAFE] overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] transition-all duration-100"
                  style={{
                    width: `${Math.round(
                      (generationProgress.done / generationProgress.total) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Smart Suggestions Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] space-y-2">
              <div className="font-bold text-[#5B21B6]">✨ اقتراح صياغة رسمية</div>
              <p className="text-[11px] text-[#6D28D9] m-0">
                توحيد همزات الألف والتاء المربوطة وصياغة القالب بأسلوب إداري معتمد.
              </p>
              <button
                type="button"
                onClick={handleSmartImproveTemplateText}
                className="w-full min-h-[34px] rounded-lg bg-[#7C3AED] text-white font-bold cursor-pointer"
              >
                تطبيق الصياغة الرسمية
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-2">
              <div className="font-bold text-[#065F46]">🎓 اقتراح تقدير للكل</div>
              <p className="text-[11px] text-[#047857] m-0">
                تعميم تقدير «امتياز مع مرتبة الشرف» على كافة المستلمين بضغطة واحدة.
              </p>
              <button
                type="button"
                onClick={() => {
                  setRecipients(unifyBatchGrades(recipients, 'امتياز'));
                  onNotify('تم تعميم التقدير "امتياز" لجميع الشهادات ✓');
                }}
                className="w-full min-h-[34px] rounded-lg bg-[#059669] text-white font-bold cursor-pointer"
              >
                تطبيق تقدير «امتياز» للكل
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
              <div className="font-bold text-[#1E3A8A]">📅 اقتراح تاريخ موحد</div>
              <p className="text-[11px] text-[#1D4ED8] m-0">
                توحيد التاريخ على كل البطاقات بالتاريخ المحدد ({unifiedDateValue}).
              </p>
              <button
                type="button"
                onClick={() => {
                  setRecipients(unifyBatchDates(recipients, unifiedDateValue));
                  onNotify(`تم توحيد التاريخ (${unifiedDateValue}) للكل ✓`);
                }}
                className="w-full min-h-[34px] rounded-lg bg-[#2563EB] text-white font-bold cursor-pointer"
              >
                توحيد التاريخ للجميع
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
              <div className="font-bold text-[#92400E]">✅ فحص جودة تلقائي</div>
              <p className="text-[11px] text-[#B45309] m-0">
                الحالة الآن: {validation.summaryBadge}
              </p>
              <button
                type="button"
                onClick={() => {
                  const res = smartAutoFixBatch(recipients, unifiedDateValue);
                  setRecipients(res.rows);
                  onNotify(
                    `✅ تم فحص وإصلاح ${res.fixedCount} صف — مكرر: ${res.duplicateCount}`
                  );
                }}
                className="w-full min-h-[34px] rounded-lg bg-[#D97706] text-white font-bold cursor-pointer"
              >
                تشغيل الفحص والإصلاح الذكي
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== STEP 4: INTERACTIVE CANVAS EDITOR, TOUCH DRAG & MODAL ==================== */}
      {workflowStep === 4 && (
        <section className="no-print space-y-3">
          {/* Generated Cards Thumbnail Strip */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-3 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <LayoutGrid className="w-4 h-4 text-[#2563EB]" />
                <span>الشهادات المولدة ({recipients.length}) — اضغط على أي بطاقة لعرضها وتعديلها:</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditThisCardOnly(false)}
                  className={`min-h-[32px] px-3 font-bold border cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: !editThisCardOnly ? '#1A237E' : '#F8FAFC',
                    color: !editThisCardOnly ? '#FFFFFF' : '#334155',
                    borderColor: '#CBD5E1',
                  }}
                >
                  ✏️ تعديل الكل
                </button>
                <button
                  type="button"
                  onClick={() => setEditThisCardOnly(true)}
                  className={`min-h-[32px] px-3 font-bold border cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: editThisCardOnly ? '#F59E0B' : '#F8FAFC',
                    color: editThisCardOnly ? '#FFFFFF' : '#334155',
                    borderColor: editThisCardOnly ? '#D97706' : '#CBD5E1',
                  }}
                >
                  ✏️ تعديل شهادة محددة ({safeIndex + 1})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markStepCompleted(4);
                    goToStep(5);
                  }}
                  className={`min-h-[32px] px-3.5 bg-[#059669] text-white font-bold cursor-pointer ${buttonRadiusClass}`}
                >
                  التالي ← التصدير
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {recipients.map((rec, idx) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setActivePreviewIndex(idx)}
                  className={`min-w-[170px] p-2 rounded-lg border text-right shrink-0 cursor-pointer transition-all ${
                    idx === safeIndex
                      ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#93C5FD]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#64748B]">
                    <span>#{idx + 1}</span>
                    <span>{rec.serial}</span>
                  </div>
                  <div className="font-bold text-xs text-[#0F172A] truncate mt-0.5">
                    {formatRecipientDisplayName(rec) || '[بدون اسم]'}
                  </div>
                  <div className="text-[10px] text-[#475569] truncate">
                    {rec.roleOrCourse} · {rec.dateStr}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Free Canvas Stage */}
          <div
            ref={previewStageRef}
            className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-3 md:p-4 space-y-3"
          >
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0] text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {/* [+ إضافة حقل / نص] */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAddFieldMenuOpen((p) => !p)}
                    className={`min-h-[34px] px-3 bg-[#1A237E] hover:bg-[#1E3A8A] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ إضافة حقل / نص</span>
                  </button>
                  {addFieldMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-[#CBD5E1] rounded-xl shadow-2xl z-50 p-1.5 grid grid-cols-2 gap-1">
                      {ELEMENT_PALETTE_ITEMS.map((item) => (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => {
                            if (item.kind === 'logo' || item.kind === 'photo') {
                              elementImageInputRef.current.kind = item.kind;
                              elementImageInputRef.current.elRef?.click();
                              setAddFieldMenuOpen(false);
                            } else {
                              handleAddElement(item.kind);
                            }
                          }}
                          className="px-2.5 py-2 text-right rounded-lg hover:bg-[#EFF6FF] font-bold text-[#0F172A] cursor-pointer"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={historyStack.length === 0}
                  onClick={handleUndo}
                  className={`min-h-[34px] px-2.5 bg-[#F8FAFC] border border-[#CBD5E1] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${buttonRadiusClass}`}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>تراجع</span>
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  className={`min-h-[34px] px-2.5 bg-[#F8FAFC] border border-[#CBD5E1] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${buttonRadiusClass}`}
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  <span>إعادة</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleLockSelected}
                  className={`min-h-[34px] px-2.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <Unlock className="w-3.5 h-3.5" />
                  <span>قفل المكان</span>
                </button>

                <button
                  type="button"
                  onClick={handleAutoRedistribute}
                  className={`min-h-[34px] px-2.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold cursor-pointer ${buttonRadiusClass}`}
                >
                  📐 إعادة توزيع تلقائية
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !templateLayoutLocked;
                    setTemplateLayoutLocked(next);
                    onNotify(
                      next
                        ? '🔒 القالب ثابت التصميم — لن يتأثر التنسيق عند تعديل الأسماء'
                        : '🔓 تم فتح تحرير أماكن القالب'
                    );
                  }}
                  className={`min-h-[34px] px-2.5 border font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: templateLayoutLocked ? '#ECFDF5' : '#F8FAFC',
                    borderColor: templateLayoutLocked ? '#A7F3D0' : '#CBD5E1',
                    color: templateLayoutLocked ? '#065F46' : '#334155',
                  }}
                >
                  {templateLayoutLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{templateLayoutLocked ? '🔒 القالب ثابت' : '🔓 القالب مرن'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunBatchExport('single-card-png')}
                  className={`min-h-[34px] px-2.5 bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileImage className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunBatchExport('single-card-jpg')}
                  className={`min-h-[34px] px-2.5 bg-[#FFE4E6] border border-[#FECDD3] text-[#9F1239] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileImage className="w-3.5 h-3.5" />
                  <span>JPG</span>
                </button>
              </div>

              {/* Navigation Arrows */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => setActivePreviewIndex((i) => Math.max(0, i - 1))}
                  className={`min-h-[32px] px-2.5 border border-[#CBD5E1] bg-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${buttonRadiusClass}`}
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
                <span className="px-2 font-bold text-[#0F172A]">
                  شهادة {safeIndex + 1} من {Math.max(1, recipients.length)}
                  {generatedActive ? ' ✓' : ''}
                </span>
                <button
                  type="button"
                  disabled={safeIndex >= recipients.length - 1}
                  onClick={() =>
                    setActivePreviewIndex((i) => Math.min(recipients.length - 1, i + 1))
                  }
                  className={`min-h-[32px] px-2.5 border border-[#CBD5E1] bg-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${buttonRadiusClass}`}
                >
                  <span>التالي</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drag Confirmation Bar ([💾 حفظ المكان الجديد] / [↩️ رجع مكانه الأصلي]) */}
            {dragConfirmBar && (
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] border border-[#34D399] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#065F46]">
                  ✋ تم تحريك «{dragConfirmBar.label}» بنجاح — هل تريد تثبيت المكان الجديد؟
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDragConfirmBar(null);
                      setPreDragSnapshot(null);
                      onNotify(`💾 تم حفظ المكان الجديد لـ «${dragConfirmBar.label}» ✓`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#059669] text-white font-bold cursor-pointer"
                  >
                    💾 حفظ المكان الجديد
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (preDragSnapshot) {
                        setActiveTemplate(preDragSnapshot.tpl);
                        setCanvasElements(preDragSnapshot.els);
                        setRecipients(preDragSnapshot.rec);
                      }
                      setDragConfirmBar(null);
                      setPreDragSnapshot(null);
                      onNotify('↩️ تم إرجاع العنصر لمكانه الأصلي بنجاح');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] font-bold cursor-pointer"
                  >
                    ↩️ رجع مكانه الأصلي
                  </button>
                </div>
              </div>
            )}

            <div className="text-[11px] text-[#64748B] flex flex-wrap items-center justify-between gap-2">
              <span>
                💡 اضغط ضغطة واحدة على أي نص أو اسم أو تاريخ أو شعار أو ختم لفتح نافذة التعديل الشاملة (5 تبويبات)، أو اسحبه بالإصبع والماوس لتغيير مكانه.
              </span>
              <span className="font-bold text-[#1A237E]">
                المستلم: {formatRecipientDisplayName(currentRecipient) || '[ غير محدد ]'}
              </span>
            </div>

            {/* Scaled Interactive Canvas */}
            <div
              className="w-full flex justify-center overflow-x-auto bg-[#F1F5F9] p-3 rounded-lg"
              style={{
                minHeight: `${Math.ceil(794 * previewScale) + 32}px`,
              }}
            >
              <div
                style={{
                  width: `${1123 * previewScale}px`,
                  height: `${794 * previewScale}px`,
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: '1123px',
                    height: '794px',
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top right',
                  }}
                >
                  <OfficialCertificateCanvas
                    template={activeTemplate}
                    recipient={currentRecipient}
                    elements={activeCardElements}
                    selectedElementId={selectedElementId}
                    selectedTarget={selectedTarget}
                    interactive={true}
                    showQrOnCard={showQrOnCard}
                    customSignatureImageUrl={customSignatureUrl}
                    customStampImageUrl={customStampUrl}
                    importedRightLogoUrl={importedLogos.rightLogoDataUrl}
                    importedLeftLogoUrl={importedLogos.leftLogoDataUrl}
                    onSelectElement={setSelectedElementId}
                    onSelectTarget={setSelectedTarget}
                    onUpdateElement={handleUpdateElement}
                    onUpdateCoreBlock={handleUpdateCoreBlock}
                    onOpenCoreModal={handleOpenCoreModal}
                    onOpenFreeModal={handleOpenFreeModal}
                    onDragCommitted={(lbl) => setDragConfirmBar({ label: lbl })}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== STEP 5: 6 EXPORTS, WHATSAPP & SAVED REGISTRY ==================== */}
      {workflowStep === 5 && (
        <section className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {/* Left: Export Actions */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 space-y-3">
            <h3 className="font-bold text-sm text-[#0F172A] m-0">
              📥 الخطوة 5: خيارات التصدير الرسمية والإرسال ({recipients.length} وثيقة)
            </h3>

            {validation.missingCount > 0 ? (
              <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] space-y-1.5">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{validation.summaryBadge}</span>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className={`px-3 py-1 bg-[#D97706] text-white font-bold cursor-pointer ${buttonRadiusClass}`}
                >
                  مراجعة الأسماء الناقصة الآن
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-bold flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4" />
                <span>{validation.summaryBadge}</span>
              </div>
            )}

            {(batchProgress || batchBusyLabel) && (
              <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] font-bold space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span>⏳ {batchProgress?.label || batchBusyLabel}</span>
                  <span>{batchProgress ? `${batchProgress.percent}%` : ''}</span>
                </div>
                {batchProgress && (
                  <div className="w-full h-2 rounded-full bg-[#DBEAFE] overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] transition-all duration-150"
                      style={{ width: `${batchProgress.percent}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* All Export Modes — Always Responsive & Non-Blocking */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleRunBatchExport('single-pdf')}
                className={`w-full min-h-[42px] px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${buttonRadiusClass}`}
              >
                <Download className="w-4 h-4" />
                <span>1. 📄 PDF واحد — كل الشهادات ({recipients.length} صفحة A4)</span>
              </button>

              <button
                type="button"
                onClick={() => handleRunBatchExport('single-html')}
                className={`w-full min-h-[42px] px-4 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${buttonRadiusClass}`}
              >
                <Globe className="w-4 h-4" />
                <span>1ب. 🌐 ملف واحد مستقل يعمل مباشرة ({recipients.length} صفحة .html)</span>
              </button>

              <button
                type="button"
                onClick={() => handleRunBatchExport('zip-pdfs')}
                className={`w-full min-h-[42px] px-4 bg-[#1A237E] hover:bg-[#1E3A8A] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${buttonRadiusClass}`}
              >
                <FileArchive className="w-4 h-4" />
                <span>2. 📦 ZIP — كل شهادة في ملف PDF باسم صاحبها</span>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleRunBatchExport('zip-pngs')}
                  className={`min-h-[40px] px-2.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileImage className="w-4 h-4" />
                  <span>3. 🖼️ صور ZIP</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRunBatchExport('word')}
                  className={`min-h-[40px] px-2.5 bg-[#2563EB] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileText className="w-4 h-4" />
                  <span>4. 📝 Word (.docx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRunBatchExport('excel')}
                  className={`min-h-[40px] px-2.5 bg-[#15803D] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>4ب. 📊 Excel</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleRunBatchExport('single-card-pdf')}
                  className={`min-h-[38px] px-2.5 bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <Download className="w-4 h-4 text-[#DC2626]" />
                  <span>5أ. شهادة PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRunBatchExport('single-card-png')}
                  className={`min-h-[38px] px-2.5 bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileImage className="w-4 h-4 text-[#D97706]" />
                  <span>5ب. تصدير صورة PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRunBatchExport('single-card-jpg')}
                  className={`min-h-[38px] px-2.5 bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                >
                  <FileImage className="w-4 h-4 text-[#E11D48]" />
                  <span>5ج. تصدير صورة JPG</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowWhatsAppPanel((p) => !p)}
                className={`w-full min-h-[40px] px-3 bg-[#16A34A] hover:bg-[#15803D] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${buttonRadiusClass}`}
              >
                <MessageCircle className="w-4 h-4" />
                <span>6. 📤 إرسال واتساب (منفرد أو جماعي لـ {recipients.length})</span>
              </button>

              <button
                type="button"
                onClick={handlePrintLandscapeBatch}
                className={`w-full min-h-[40px] px-4 bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${buttonRadiusClass}`}
              >
                <Printer className="w-4 h-4" />
                <span>طباعة A4 بالعرض (300 DPI) للكل</span>
              </button>
            </div>

            {/* Post-Export Quick Actions */}
            {lastExportSummary && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#34D399] space-y-2">
                <div className="font-bold text-[#065F46]">
                  ✅ تم تصدير «{lastExportSummary.label}» بنجاح!
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRunBatchExport(lastExportSummary.mode)}
                    className="px-3 py-1.5 rounded-lg bg-[#059669] text-white font-bold cursor-pointer"
                  >
                    📥 تحميل الملف مجدداً
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] font-bold cursor-pointer"
                  >
                    ✏️ إعادة التعديل ثم التصدير
                  </button>
                </div>
              </div>
            )}

            {/* WhatsApp Panel */}
            {showWhatsAppPanel && (
              <div className="p-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] space-y-2 max-h-56 overflow-y-auto">
                <button
                  type="button"
                  onClick={async () => {
                    const allText = recipients
                      .map((r) => buildWhatsAppMessageText(r, activeTemplate.kind))
                      .join('\n');
                    const ok = await copyTextToClipboard(allText);
                    onNotify(ok ? 'تم نسخ جميع رسائل التهنئة ✓' : 'تعذر النسخ');
                  }}
                  className="text-[11px] font-bold text-[#065F46] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>نسخ كل رسائل التهنئة دفعة واحدة</span>
                </button>
                {recipients.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 bg-white p-1.5 rounded border border-[#DCFCE7]"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A] truncate">
                        {r.fullName || '[بدون اسم]'}
                      </div>
                      <div className="text-[10px] text-[#64748B] truncate">
                        {buildWhatsAppMessageText(r, activeTemplate.kind)}
                      </div>
                    </div>
                    <a
                      href={buildWhatsAppUrl(r, activeTemplate.kind)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-[#16A34A] text-white rounded text-[10.5px] font-bold shrink-0"
                    >
                      إرسال
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Saved Batches Registry */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 space-y-3">
            <div className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#2563EB]" />
              <span>سجل الشهادات والإفادات المحفوظة ({registryList.length})</span>
            </div>
            {registryList.length === 0 ? (
              <div className="p-6 text-center text-[#64748B] bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                لا توجد دفعات محفوظة بعد — نفّذ الخطوة 3 لتوليد وتوثيق أول دفعة هنا.
              </div>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto">
                {registryList.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1E3A8A]">
                        {entry.templateName} ({entry.count})
                      </span>
                      <span className="text-[10.5px] text-[#64748B]">
                        {entry.createdAt}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#475569] truncate">
                      الأسماء: {entry.names.slice(0, 4).join('، ')}
                      {entry.names.length > 4 ? ` (+${entry.names.length - 4})` : ''}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const foundTpl =
                            allCombinedTemplates.find((t) => t.id === entry.templateId) ||
                            activeTemplate;
                          setActiveTemplate(foundTpl);
                          setRecipients(entry.recipients);
                          setActivePreviewIndex(0);
                          setGeneratedActive(true);
                          onNotify(`تم فتح الدفعة (${entry.count}) لإعادة الطباعة ✓`);
                        }}
                        className="px-3 py-1 bg-[#2563EB] text-white rounded-lg font-bold cursor-pointer"
                      >
                        🖨️ إعادة طباعة وتصدير
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const foundTpl =
                            allCombinedTemplates.find((t) => t.id === entry.templateId) ||
                            activeTemplate;
                          setActiveTemplate(foundTpl);
                          setRecipients(entry.recipients);
                          setActivePreviewIndex(0);
                          setGeneratedActive(true);
                          goToStep(4);
                          onNotify(`تمت استعادة الدفعة للتعديل المباشر ✓`);
                        }}
                        className="px-3 py-1 bg-white border border-[#CBD5E1] text-[#0F172A] rounded-lg font-bold cursor-pointer"
                      >
                        ✏️ فتح للتعديل
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Keep Official Ready Statement Phrases accessible when on step 1 or 4 */}
      {workflowStep === 1 && !templateEditorOpen && (
        <div className="no-print bg-white border border-[#E2E8F0] rounded-xl p-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#0F172A]">مكتبة الصياغات السريعة:</span>
          {READY_STATEMENT_TEXT_LIBRARY.map((lib) => (
            <button
              key={lib.id}
              type="button"
              onClick={() => {
                updateTemplateField({ introLine: lib.templateText });
                onNotify(`تم تطبيق صيغة: ${lib.label}`);
              }}
              className="px-2.5 py-1 bg-[#F8FAFC] border border-[#CBD5E1] hover:border-[#2563EB] rounded-lg font-semibold cursor-pointer"
            >
              {lib.label}
            </button>
          ))}
        </div>
      )}

      {/* Hidden Capture & Landscape Print Stage Rendering All Recipients */}
      <div
        aria-hidden="true"
        className="cert-print-batch-stage fixed -left-[9999px] top-0 pointer-events-none"
      >
        {recipients.map((rec) => (
          <div key={rec.id} className="cert-print-page">
            <OfficialCertificateCanvas
              template={activeTemplate}
              recipient={rec}
              elements={rec.perCardElementsOverride || canvasElements}
              selectedElementId={null}
              interactive={false}
              showQrOnCard={showQrOnCard}
              customSignatureImageUrl={customSignatureUrl}
              customStampImageUrl={customStampUrl}
              importedRightLogoUrl={importedLogos.rightLogoDataUrl}
              importedLeftLogoUrl={importedLogos.leftLogoDataUrl}
              cardRef={(el) => {
                batchCardRefs.current[rec.id] = el;
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
