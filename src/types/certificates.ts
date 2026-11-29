import { CvFontId } from './cv';

export type CertificateKind = 'certificate' | 'statement';

export type CertCanvasElementKind =
  | 'free-text'
  | 'name'
  | 'date'
  | 'signature'
  | 'stamp'
  | 'logo'
  | 'photo'
  | 'divider'
  | 'serial'
  | 'qr';

export type CoreElementKey =
  | 'right-logo'
  | 'left-logo'
  | 'header-title'
  | 'stars'
  | 'intro-line'
  | 'recipient-name'
  | 'body-before'
  | 'recipient-role'
  | 'body-after'
  | 'closing-line'
  | 'signer'
  | 'stamp'
  | 'serial'
  | 'qr';

export interface CoreBlockStyleOverride {
  dxPercent?: number; // -45..45 relative to natural anchor
  dyPercent?: number; // -45..45 relative to natural anchor
  scale?: number; // 0.5..2.2
  widthPercent?: number; // optional explicit width box %
  fontSizePx?: number;
  fontId?: CvFontId;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'right' | 'center' | 'left';
  rotationDeg?: number;
  locked?: boolean;
  zIndex?: number;
  opacity?: number; // 0.1..1
  frameBorder?: boolean;
  frameColor?: string;
  textOverride?: string;
  imageDataUrl?: string;
  hidden?: boolean;
}

export type CertSelectionTarget =
  | { source: 'core'; key: CoreElementKey }
  | { source: 'free'; id: string };

export interface CertCanvasElement {
  id: string;
  kind: CertCanvasElementKind;
  label: string;
  text: string;
  xPercent: number; // 0..100 (from left)
  yPercent: number; // 0..100 (from top)
  widthPercent: number; // 8..90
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
  opacity?: number;
  frameBorder?: boolean;
  frameColor?: string;
  imageDataUrl?: string;
}

export interface CertTemplateVisualStyle {
  variant:
    | 'official-beheira-statement'
    | 'classic-gold'
    | 'modern-blue'
    | 'course-emerald'
    | 'workshop-violet'
    | 'child-star'
    | 'experience-navy'
    | 'honor-royal'
    | 'rehab-teal'
    | 'statement-general';
  outerBorderColor: string;
  innerBorderColor: string;
  accentColor: string;
  secondaryAccent: string;
  titleColor: string;
  bodyTextColor: string;
  showCornerTriangles: boolean;
  roundedInnerPx: number;
  showStarsRow: boolean;
  starsCount: number;
}

export interface CertificateTemplateDef {
  id: string;
  name: string;
  description?: string;
  kind: CertificateKind;
  isDefaultOfficial?: boolean;
  isCustomSaved?: boolean;
  isBlankCustom?: boolean;
  backgroundColor?: string;
  backgroundImageDataUrl?: string;
  headerTitle: string;
  subtitle?: string;
  introLine: string;
  bodyParagraphBeforeName: string;
  bodyParagraphAfterRole: string;
  closingLine: string;
  signerTitle: string;
  signerName: string;
  rightEntityTitle: string;
  rightEntitySub: string;
  leftEntityTitle: string;
  leftEntitySub: string;
  rightLogoDataUrl?: string;
  leftLogoDataUrl?: string;
  style: CertTemplateVisualStyle;
  defaultElements: CertCanvasElement[];
  coreBlocks?: Partial<Record<CoreElementKey, CoreBlockStyleOverride>>;
}

export interface CertRecipientRow {
  id: string;
  serial: string;
  titlePrefix?: string; // اللقب مثل: د / أ / م / أستاذ / أستاذة (اختياري)
  fullName: string;
  roleOrCourse: string;
  branch?: string;
  grade: string;
  dateStr: string;
  phone: string;
  notes?: string;
  status: 'valid' | 'incomplete';
  issues: string[];
  perCardElementsOverride?: CertCanvasElement[];
  perCardCoreBlocksOverride?: Partial<Record<CoreElementKey, CoreBlockStyleOverride>>;
  perCardTitleOverride?: string;
  perCardIntroOverride?: string;
}

export interface ImportedLogosConfig {
  rightLogoDataUrl: string;
  leftLogoDataUrl: string;
  rightLogoOriginalUrl?: string;
  leftLogoOriginalUrl?: string;
  updatedAt: string;
}

export interface WorkspaceAttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  kind: 'pdf' | 'image' | 'word' | 'excel' | 'other';
  dataUrl: string;
  originalDataUrl?: string;
}

export interface CertBatchRegistryEntry {
  id: string;
  createdAt: string;
  templateId: string;
  templateName: string;
  kind: CertificateKind;
  count: number;
  names: string[];
  recipients: CertRecipientRow[];
}

export type CertWorkflowStep = 1 | 2 | 3 | 4 | 5;

export interface CertWorkflowSnapshot {
  savedAt: string;
  step: CertWorkflowStep;
  template: CertificateTemplateDef;
  elements: CertCanvasElement[];
  recipients: CertRecipientRow[];
  completedSteps: CertWorkflowStep[];
  showQrOnCard: boolean;
  customSignatureUrl: string;
  customStampUrl: string;
}

export const CORE_ELEMENT_LABELS: Record<CoreElementKey, string> = {
  'right-logo': 'الشعار الأيمن (مديرية الشباب والرياضة)',
  'left-logo': 'الشعار الأيسر (مركز التأهيل والتخاطب)',
  'header-title': 'العنوان الرئيسي',
  stars: 'شريط النجوم',
  'intro-line': 'الجملة الافتتاحية',
  'recipient-name': 'اسم الشخص الكامل',
  'body-before': 'جهة العمل / البرنامج',
  'recipient-role': 'الوظيفة والتاريخ',
  'body-after': 'إطار التعاون والفقرة الختامية',
  'closing-line': 'عبارة التحية والختام',
  signer: 'التوقيع والموقّع الرسمي',
  stamp: 'الختم الرسمي المعتمد',
  serial: 'الرقم التسلسلي الموثق',
  qr: 'رمز التحقق QR Code',
};

export const READY_STATEMENT_TEXT_LIBRARY: {
  id: string;
  label: string;
  templateText: string;
}[] = [
  {
    id: 'stmt-course',
    label: 'إفادة حضور دورة',
    templateText:
      'تشهد إدارة المركز بأن السيد / [الاسم الكامل] قد حضر واجتاز الدورة التدريبية بعنوان: [الوظيفة / الدورة] بتاريخ [التاريخ] بنجاح والتزام.',
  },
  {
    id: 'stmt-child',
    label: 'إفادة التحاق طفل',
    templateText:
      'تفيد إدارة المركز بأن الطفل / [الاسم الكامل] قد التحق ببرنامج: [الوظيفة / الدورة] اعتباراً من تاريخ [التاريخ] وينتظم في الجلسات المقررة.',
  },
  {
    id: 'stmt-work',
    label: 'إفادة خبرة عمل',
    templateText:
      'تشهد إدارة المركز بأن السيد / [الاسم الكامل] قد عمل لدينا بوظيفة: [الوظيفة / الدورة] في الفترة من [التاريخ] حتى تاريخه، وقد أظهر كفاءة مهنية عالية.',
  },
  {
    id: 'stmt-official-beheira',
    label: 'النص الرسمي — مديرية الشباب والرياضة بالبحيرة',
    templateText:
      'تتشرف مديرية الشباب والرياضة بمحافظة البحيرة بأن تفيد بأن:',
  },
];
