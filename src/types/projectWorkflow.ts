import { AccentTheme, PaperTone, ReportData, ReportLanguage } from './report';
import { LightThemeId } from './studio';

export type ProjectWorkflowType = 'certificate' | 'report' | 'evaluation' | 'form';
export type ProjectTemplateMode = 'fixed' | 'smart' | 'custom';
export type ProjectLogosMode = 'imported' | 'none' | 'import-new';
export type ProjectDesignMode = 'fixed' | 'smart-suggested';
export type ProjectExportPreference = 'pdf' | 'word' | 'excel' | 'png' | 'jpg';

export interface NewProjectConfig {
  projectType: ProjectWorkflowType;
  templateMode: ProjectTemplateMode;
  showTitlePrefix: boolean;
  titlePrefixText: string;
  logosMode: ProjectLogosMode;
  linguisticAudit: boolean;
  designMode: ProjectDesignMode;
  preferredExport: ProjectExportPreference;
  projectTitle?: string;
}

export const DEFAULT_NEW_PROJECT_CONFIG: NewProjectConfig = {
  projectType: 'report',
  templateMode: 'smart',
  showTitlePrefix: true,
  titlePrefixText: 'السيد /',
  logosMode: 'imported',
  linguisticAudit: true,
  designMode: 'smart-suggested',
  preferredExport: 'pdf',
  projectTitle: '',
};

export type ContentToneStyle = 'formal' | 'very-formal' | 'simplified';
export type ContentLengthMode = 'short' | 'medium' | 'detailed';

export interface SmartGenerationOptions {
  tone: ContentToneStyle;
  length: ContentLengthMode;
  includeIntro: boolean;
  includeDetails: boolean;
  includeConclusion: boolean;
  includeRecommendations: boolean;
  includeTable: boolean;
  includeList: boolean;
  includeSignature: boolean;
}

export const DEFAULT_GENERATION_OPTIONS: SmartGenerationOptions = {
  tone: 'formal',
  length: 'medium',
  includeIntro: true,
  includeDetails: true,
  includeConclusion: true,
  includeRecommendations: true,
  includeTable: false,
  includeList: true,
  includeSignature: true,
};

export interface GeneratedContentPreview {
  title: string;
  subtitle: string;
  childName: string;
  childTitlePrefix?: string;
  reportDate: string;
  professionalTitle: string;
  preparedBy: string;
  diagnosis: string;
  introParagraph: string;
  detailsParagraph: string;
  conclusionParagraph: string;
  listItems: string[];
  recommendations: string[];
  tableHeaders?: string[];
  tableRows?: string[][];
  signatureLine?: string;
  extractedFactsSummary: string[];
  missingWarnings: string[];
}

export type LinguisticIssueCategory =
  | 'spelling'
  | 'grammar'
  | 'punctuation'
  | 'missing-name'
  | 'missing-date';

export interface LinguisticIssueItem {
  id: string;
  fieldKey: keyof ReportData | 'summaryText' | 'planGoals';
  fieldLabel: string;
  category: LinguisticIssueCategory;
  categoryLabel: string;
  originalSnippet: string;
  suggestedSnippet: string;
  reason: string;
  status: 'pending' | 'fixed' | 'ignored';
}

export interface SmartDesignPreset {
  id: string;
  name: string;
  subtitle: string;
  accentTheme: AccentTheme;
  paperTone: PaperTone;
  lightThemeId: LightThemeId;
  previewPrimary: string;
  previewSecondary: string;
  previewBg: string;
  previewBorder: string;
}

export type ExportScopeOption = 'all' | 'current-page' | 'selected-only';
export type ExportQualityOption = 'normal' | 'high';
export type ExportFormatOption = 'pdf' | 'word' | 'excel' | 'png' | 'jpg' | 'html' | 'print';

export interface PreExportSettings {
  format: ExportFormatOption;
  scope: ExportScopeOption;
  quality: ExportQualityOption;
  pageNumber: 1 | 2;
}

export type FormFieldInputType = 'text' | 'select' | 'date' | 'signature' | 'image';
export type FormDesignChoice = 'original' | 'changed' | 'new-generated';

export interface FormFieldItem {
  id: string;
  label: string;
  type: FormFieldInputType;
  value: string;
  options?: string[];
  imageDataUrl?: string;
}

export interface EditableFormDocument {
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  createdAt: string;
  designChoice: FormDesignChoice;
  designPalette: 'classic-blue' | 'calm-green' | 'warm-bronze';
  originalPreviewDataUrl?: string;
  sourceFileName?: string;
  isLockedTemplate: boolean;
  fields: FormFieldItem[];
  notes: string;
}

export interface AutosaveWorkspaceSnapshot {
  savedAtIso: string;
  savedAtTimeLabel: string;
  activeRecordId: string | null;
  language: ReportLanguage;
  arData: ReportData;
  enData: ReportData | null;
  rawProjectContent: string;
  extrasJson: string;
  visibilityJson: string;
  selectionsJson: string;
}
