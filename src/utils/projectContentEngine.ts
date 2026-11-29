import { ReportData } from '../types/report';
import { ReportExtras } from '../types/studio';
import {
  AutosaveWorkspaceSnapshot,
  EditableFormDocument,
  FormFieldItem,
  GeneratedContentPreview,
  LinguisticIssueItem,
  NewProjectConfig,
  SmartDesignPreset,
  SmartGenerationOptions,
} from '../types/projectWorkflow';
import {
  cleanExtractedDocumentText,
  fixPunctuationAndSpacing,
  fixSpellingInText,
  normalizeNumbersAndDatesInText,
} from './smartAutoFormatter';

export const AUTOSAVE_SNAPSHOT_KEY = 'shamel_autosave_snapshot_v1';
export const CUSTOM_FORM_TEMPLATES_KEY = 'shamel_custom_form_templates_v1';

export const SMART_DESIGN_PRESETS: SmartDesignPreset[] = [
  {
    id: 'royal-official-blue',
    name: 'الكلاسيكي الرسمي الأزرق الملكي',
    subtitle: 'تصميم مؤسسي رسمي رفيع المستوى للتقارير الموجهة للمدارس والجهات الرسمية',
    accentTheme: 'lapis',
    paperTone: 'white',
    lightThemeId: 'calm-blue',
    previewPrimary: '#1E3A8A',
    previewSecondary: '#8C6D3F',
    previewBg: '#FFFFFF',
    previewBorder: '#DBEAFE',
  },
  {
    id: 'rehab-calm-green',
    name: 'التأهيلي الهادئ الأخضر الطبي',
    subtitle: 'ألوان مريحة للعين ملائمة لتقارير التقييم التأهيلي والاستمارات الأسرية',
    accentTheme: 'forest',
    paperTone: 'white',
    lightThemeId: 'mint-green',
    previewPrimary: '#14532D',
    previewSecondary: '#785A28',
    previewBg: '#FFFFFF',
    previewBorder: '#D1FAE5',
  },
  {
    id: 'academic-warm-gold',
    name: 'الأكاديمي الدافئ الكلاسيكي',
    subtitle: 'خلفية ورقية دافئة متوازنة مناسبة للوثائق التربوية والشهادات المطوّلة',
    accentTheme: 'bronze',
    paperTone: 'archival',
    lightThemeId: 'warm-beige',
    previewPrimary: '#292524',
    previewSecondary: '#78350F',
    previewBg: '#FAF8F5',
    previewBorder: '#E7DDD0',
  },
];

function extractLabeledField(text: string, patterns: RegExp[]): string {
  for (const rx of patterns) {
    const match = text.match(rx);
    if (match && match[1]) {
      const cleaned = match[1].trim().replace(/^[:/\-–—\s]+|[:/\-–—\s]+$/g, '');
      if (cleaned && cleaned !== '[ ... ]' && cleaned.length >= 2) {
        return cleaned;
      }
    }
  }
  return '';
}

function extractAllDates(text: string): string[] {
  const normalized = normalizeNumbersAndDatesInText(text);
  const matches = normalized.match(/\b(?:\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/g) || [];
  return Array.from(new Set(matches));
}

function splitCleanSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.؟!؛])\s+/))
    .map((s) => s.trim())
    .filter((s) => s.length > 4);
}

/**
 * Strictly grounded generator:
 * NEVER invents names, dates, or job titles.
 * Uses ONLY facts entered or imported by the user; missing fields remain "[ ... ]".
 */
export function generateGroundedContentFromRaw(
  rawText: string,
  options: SmartGenerationOptions,
  projectConfig?: Partial<NewProjectConfig>,
  currentReport?: Partial<ReportData>
): GeneratedContentPreview {
  const cleanedRaw = fixPunctuationAndSpacing(
    fixSpellingInText(cleanExtractedDocumentText(rawText || ''))
  );
  const lines = cleanedRaw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const extractedName = extractLabeledField(cleanedRaw, [
    /(?:اسم\s*(?:الطفل|الحالة|الطالب|المستفيد|المتدرب|الموظف|الشخص)?|الاسم)\s*[:\-]\s*([^\n،؛]{2,60})/i,
    /(?:Name|Student|Client)\s*[:\-]\s*([^\n,;]{2,60})/i,
  ]);
  const extractedRole = extractLabeledField(cleanedRaw, [
    /(?:الوظيفة|المسمى\s*الوظيفي|الصفة|التخصص|الدور)\s*[:\-]\s*([^\n]{2,70})/i,
    /(?:Title|Role|Position)\s*[:\-]\s*([^\n]{2,70})/i,
  ]);
  const extractedDiagnosis = extractLabeledField(cleanedRaw, [
    /(?:التشخيص|الموضوع|الحالة|نوع\s*الصعوبة|الشكوى)\s*[:\-]\s*([^\n]{3,90})/i,
    /(?:Diagnosis|Subject)\s*[:\-]\s*([^\n]{3,90})/i,
  ]);
  const extractedTitle = extractLabeledField(cleanedRaw, [
    /(?:عنوان\s*(?:التقرير|المستند|الوثيقة|الشهادة|الاستمارة)|العنوان)\s*[:\-]\s*([^\n]{3,110})/i,
  ]);
  const extractedPreparedBy = extractLabeledField(cleanedRaw, [
    /(?:إعداد|الأخصائي|المعد|المشرف|المدير)\s*[:\-]\s*([^\n]{2,60})/i,
  ]);

  const foundDates = extractAllDates(cleanedRaw);
  const resolvedDate =
    foundDates[0] ||
    (currentReport?.reportDate && currentReport.reportDate !== '[ ... ]'
      ? currentReport.reportDate
      : '[ ... ]');

  const resolvedName =
    extractedName ||
    (currentReport?.childName &&
    currentReport.childName !== '[ ... ]' &&
    currentReport.childName !== 'Adnan A HEMIDA'
      ? currentReport.childName
      : '[ ... ]');

  const resolvedRole =
    extractedRole ||
    (currentReport?.professionalTitle && currentReport.professionalTitle !== '[ ... ]'
      ? currentReport.professionalTitle
      : '[ ... ]');

  const resolvedPreparedBy =
    extractedPreparedBy ||
    (currentReport?.preparedBy && currentReport.preparedBy !== '[ ... ]'
      ? currentReport.preparedBy
      : '[ ... ]');

  const resolvedDiagnosis = extractedDiagnosis || '[ ... ]';

  const bulletCandidates = lines
    .filter((l) => /^([•\-*●▪]|\d+[.)\-])/.test(l))
    .map((l) => l.replace(/^([•\-*●▪]|\d+[.)\-])\s*/, '').trim())
    .filter(Boolean);

  const recLines = lines
    .filter((l) => /(?:توصي|نوصي|يفضل|ينصح|ضرورة|متابعة|توفير|جدول|تخفيف|دعم)/.test(l))
    .map((l) => l.replace(/^([•\-*●▪]|\d+[.)\-])\s*/, '').trim());

  const narrativeLines = lines.filter(
    (l) =>
      !/^(?:الاسم|الوظيفة|التاريخ|التشخيص|العنوان|إعداد|Name|Date|Title)\s*[:\-]/i.test(l)
  );

  const sentences = splitCleanSentences(narrativeLines.join('\n'));
  const maxBodySentences =
    options.length === 'short' ? 2 : options.length === 'medium' ? 4 : sentences.length;
  const bodySlice = sentences.slice(0, Math.max(1, maxBodySentences));

  const tonePrefix =
    options.tone === 'very-formal'
      ? 'بناءً على المعطيات والبيانات الموثقة الواردة في ملف الحالة، نعرض ما يلي بصورة رسمية معتمدة: '
      : options.tone === 'formal'
      ? 'استناداً إلى المعلومات المدخلة والوقائع الملاحظة: '
      : 'ملخص واضح للمحتوى المدخل: ';

  const rawBodyParagraph =
    bodySlice.length > 0
      ? bodySlice.join(' ')
      : cleanedRaw || '[ ... ]';

  const introParagraph = options.includeIntro
    ? bodySlice.length > 0
      ? `${tonePrefix}${bodySlice[0]}`
      : '[ ... ]'
    : '';

  const detailsParagraph = options.includeDetails
    ? bodySlice.length > 1
      ? bodySlice.slice(1).join(' ')
      : rawBodyParagraph
    : '';

  const conclusionParagraph = options.includeConclusion
    ? options.tone === 'very-formal'
      ? 'وتبقى هذه الخلاصة محصورة في المعطيات والملاحظات المثبتة أعلاه دون أي إضافة خارج البيانات المدخلة.'
      : options.tone === 'formal'
      ? 'تم إعداد هذه الفقرة بناءً على البيانات المرفقة فقط تمهيداً للاعتماد والمتابعة.'
      : 'هذا الملخص يعتمد على المعلومات المدخلة فقط وجاهز للمراجعة.'
    : '';

  const resolvedListItems = options.includeList
    ? bulletCandidates.length > 0
      ? bulletCandidates
      : bodySlice.slice(0, options.length === 'short' ? 2 : 5)
    : [];

  const resolvedRecommendations = options.includeRecommendations
    ? recLines.length > 0
      ? Array.from(new Set(recLines))
      : resolvedListItems.slice(0, 4)
    : [];

  const tableRows: string[][] = [];
  if (options.includeTable) {
    tableRows.push(['الاسم', resolvedName]);
    tableRows.push(['التاريخ', resolvedDate]);
    tableRows.push(['الموضوع / التشخيص', resolvedDiagnosis]);
    if (resolvedRole !== '[ ... ]') {
      tableRows.push(['الصفة / الوظيفة', resolvedRole]);
    }
    if (resolvedListItems[0]) {
      tableRows.push(['أبرز الملاحظات', resolvedListItems[0]]);
    }
  }

  const projectTypeLabel =
    projectConfig?.projectType === 'certificate'
      ? 'وثيقة / شهادة خبرة'
      : projectConfig?.projectType === 'evaluation'
      ? 'تقرير تقييم حالة'
      : projectConfig?.projectType === 'form'
      ? 'استمارة بيانات وتقييم'
      : 'تقرير رسمي معتمد';

  const finalTitle =
    extractedTitle ||
    (resolvedName !== '[ ... ]'
      ? `${projectTypeLabel} — ${resolvedName}`
      : projectTypeLabel);

  const extractedFactsSummary: string[] = [];
  if (resolvedName !== '[ ... ]') extractedFactsSummary.push(`الاسم المستخرج: ${resolvedName}`);
  if (resolvedDate !== '[ ... ]') extractedFactsSummary.push(`التاريخ المستخرج: ${resolvedDate}`);
  if (resolvedRole !== '[ ... ]') extractedFactsSummary.push(`الصفة/الوظيفة: ${resolvedRole}`);
  if (resolvedDiagnosis !== '[ ... ]') extractedFactsSummary.push(`الموضوع: ${resolvedDiagnosis}`);

  const missingWarnings: string[] = [];
  if (resolvedName === '[ ... ]') missingWarnings.push('الاسم غير مذكور في النص المدخل (تُرك [ ... ] بدون اختراع).');
  if (resolvedDate === '[ ... ]') missingWarnings.push('التاريخ غير مذكور في النص المدخل (تُرك [ ... ] بدون تأليف).');
  if (!cleanedRaw) missingWarnings.push('حقل المحتوى فارغ — اكتب أو الصق أو استورد ملفاً أولاً.');

  return {
    title: finalTitle,
    subtitle: resolvedDiagnosis !== '[ ... ]' ? resolvedDiagnosis : projectTypeLabel,
    childName: resolvedName,
    childTitlePrefix: projectConfig?.showTitlePrefix ? projectConfig.titlePrefixText || 'السيد /' : undefined,
    reportDate: resolvedDate,
    professionalTitle: resolvedRole,
    preparedBy: resolvedPreparedBy,
    diagnosis: resolvedDiagnosis,
    introParagraph: introParagraph || '[ ... ]',
    detailsParagraph: detailsParagraph || '[ ... ]',
    conclusionParagraph,
    listItems: resolvedListItems,
    recommendations: resolvedRecommendations,
    tableHeaders: options.includeTable ? ['البند', 'البيان المستخرج من المحتوى'] : undefined,
    tableRows: options.includeTable ? tableRows : undefined,
    signatureLine: options.includeSignature
      ? resolvedPreparedBy !== '[ ... ]'
        ? `${resolvedPreparedBy} — ${resolvedRole}`
        : '[ التوقيع والاعتماد ]'
      : undefined,
    extractedFactsSummary,
    missingWarnings,
  };
}

export function scanDocumentLinguisticIssues(
  data: ReportData,
  extras?: ReportExtras
): LinguisticIssueItem[] {
  const issues: LinguisticIssueItem[] = [];
  const pushIssue = (item: Omit<LinguisticIssueItem, 'id' | 'status'>) => {
    issues.push({
      ...item,
      id: `ling-${item.fieldKey}-${issues.length + 1}`,
      status: 'pending',
    });
  };

  const textFields: Array<{ key: keyof ReportData; label: string; value: string }> = [
    { key: 'reportTitle', label: 'عنوان التقرير', value: data.reportTitle },
    { key: 'reportSubtitle', label: 'العنوان الفرعي', value: data.reportSubtitle },
    { key: 'schoolAddressee', label: 'الجهة الموجه إليها', value: data.schoolAddressee },
    { key: 'diagnosis', label: 'التشخيص / الموضوع', value: data.diagnosis },
    { key: 'backgroundParagraph1', label: 'الخلفية — فقرة 1', value: data.backgroundParagraph1 },
    { key: 'backgroundParagraph2', label: 'الخلفية — فقرة 2', value: data.backgroundParagraph2 },
    { key: 'envIntro', label: 'مقدمة البيئة', value: data.envIntro },
    { key: 'envPositive', label: 'البيئة الإيجابية', value: data.envPositive },
    { key: 'opinionParagraph1', label: 'الرأي المهني 1', value: data.opinionParagraph1 },
    { key: 'opinionParagraph2', label: 'الرأي المهني 2', value: data.opinionParagraph2 },
    { key: 'opinionParagraph3', label: 'الرأي المهني 3', value: data.opinionParagraph3 },
    { key: 'coreGoalQuote', label: 'الهدف الأساسي', value: data.coreGoalQuote },
  ];

  for (const fld of textFields) {
    const val = (fld.value || '').trim();
    if (!val || val === '[ ... ]') continue;
    const spelled = fixSpellingInText(val);
    if (spelled !== val) {
      pushIssue({
        fieldKey: fld.key,
        fieldLabel: fld.label,
        category: 'spelling',
        categoryLabel: 'خطأ إملائي',
        originalSnippet: val.slice(0, 120),
        suggestedSnippet: spelled,
        reason: 'تم رصد كلمة تحتاج لتصحيح إملائي أو همزة/تاء مربوطة',
      });
    }
    const punctuated = fixPunctuationAndSpacing(spelled);
    if (punctuated !== spelled) {
      pushIssue({
        fieldKey: fld.key,
        fieldLabel: fld.label,
        category: 'punctuation',
        categoryLabel: 'علامات ترقيم / مسافات',
        originalSnippet: spelled.slice(0, 120),
        suggestedSnippet: punctuated,
        reason: 'مسافات مكررة أو تباعد غير منضبط حول الفواصل والنقط',
      });
    }
  }

  if (extras?.summaryText && extras.summaryText.trim()) {
    const sVal = extras.summaryText.trim();
    const sFixed = fixPunctuationAndSpacing(fixSpellingInText(sVal));
    if (sFixed !== sVal) {
      pushIssue({
        fieldKey: 'summaryText',
        fieldLabel: 'الملخص التنفيذي',
        category: 'grammar',
        categoryLabel: 'تنسيق لغوي وإملائي',
        originalSnippet: sVal.slice(0, 120),
        suggestedSnippet: sFixed,
        reason: 'تحسين الصياغة والإملاء وعلامات الترقيم في الملخص',
      });
    }
  }

  // Missing names checks
  if (!data.childName || !data.childName.trim() || data.childName.trim() === '[ ... ]') {
    pushIssue({
      fieldKey: 'childName',
      fieldLabel: 'اسم الحالة / المستفيد',
      category: 'missing-name',
      categoryLabel: 'اسم ناقص',
      originalSnippet: data.childName || '(فارغ)',
      suggestedSnippet: data.childName || '[ ... ]',
      reason: 'اسم الحالة غير مكتمل — يرجى كتابته يدوياً أو تعديله بالضغط عليه',
    });
  }
  if (!data.preparedBy || !data.preparedBy.trim() || data.preparedBy.trim() === '[ ... ]') {
    pushIssue({
      fieldKey: 'preparedBy',
      fieldLabel: 'اسم معد التقرير',
      category: 'missing-name',
      categoryLabel: 'اسم ناقص',
      originalSnippet: data.preparedBy || '(فارغ)',
      suggestedSnippet: data.preparedBy || '[ ... ]',
      reason: 'اسم الأخصائي / معد التقرير غير محدد',
    });
  }

  // Missing or non-standard dates
  const dateFields: Array<{ key: keyof ReportData; label: string; value: string }> = [
    { key: 'reportDate', label: 'تاريخ التقرير', value: data.reportDate },
    { key: 'signDate', label: 'تاريخ الاعتماد والتوقيع', value: data.signDate },
  ];
  for (const df of dateFields) {
    const raw = (df.value || '').trim();
    if (!raw || raw === '[ ... ]') {
      pushIssue({
        fieldKey: df.key,
        fieldLabel: df.label,
        category: 'missing-date',
        categoryLabel: 'تاريخ ناقص',
        originalSnippet: raw || '(فارغ)',
        suggestedSnippet: new Date().toISOString().slice(0, 10).replace(/-/g, '/'),
        reason: 'التاريخ مفقود — يمكن إدراج تاريخ اليوم أو تعديله يدوياً',
      });
    } else {
      const normalized = normalizeNumbersAndDatesInText(raw);
      if (normalized !== raw) {
        pushIssue({
          fieldKey: df.key,
          fieldLabel: df.label,
          category: 'missing-date',
          categoryLabel: 'توحيد صيغة التاريخ',
          originalSnippet: raw,
          suggestedSnippet: normalized,
          reason: 'تحويل الأرقام إلى صيغة قياسية موحدة',
        });
      }
    }
  }

  return issues;
}

export function parseRawTextIntoEditableForm(
  rawText: string,
  fileName?: string,
  previewDataUrl?: string
): EditableFormDocument {
  const cleaned = cleanExtractedDocumentText(rawText || '');
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const fields: FormFieldItem[] = [];
  lines.forEach((line, idx) => {
    const colonMatch = line.match(/^([^:]{2,55}):\s*(.*)$/);
    if (colonMatch) {
      const lbl = colonMatch[1].trim();
      const val = colonMatch[2].trim();
      const isDate = /(?:تاريخ|date|ميلاد)/i.test(lbl);
      const isSign = /(?:توقيع|signature|اعتماد)/i.test(lbl);
      const hasSlashOptions = val.includes('/') && val.split('/').length >= 2 && val.length < 70;
      fields.push({
        id: `fld-${Date.now()}-${idx}`,
        label: lbl,
        type: isSign ? 'signature' : isDate ? 'date' : hasSlashOptions ? 'select' : 'text',
        value: hasSlashOptions ? val.split('/')[0].trim() : val || '',
        options: hasSlashOptions
          ? val.split('/').map((o) => o.trim()).filter(Boolean)
          : undefined,
      });
    } else if (line.length > 3 && fields.length < 18) {
      fields.push({
        id: `fld-${Date.now()}-${idx}`,
        label: `بند ${fields.length + 1}`,
        type: 'text',
        value: line,
      });
    }
  });

  if (fields.length === 0) {
    fields.push(
      { id: `fld-${Date.now()}-1`, label: 'الاسم الكامل', type: 'text', value: '' },
      { id: `fld-${Date.now()}-2`, label: 'تاريخ التقييم', type: 'date', value: '' },
      {
        id: `fld-${Date.now()}-3`,
        label: 'المستوى العام',
        type: 'select',
        value: 'جيد',
        options: ['ممتاز', 'جيد', 'يحتاج دعم', 'مكثف'],
      },
      { id: `fld-${Date.now()}-4`, label: 'ملاحظات الأخصائي', type: 'text', value: '' },
      { id: `fld-${Date.now()}-5`, label: 'توقيع الأخصائي', type: 'signature', value: '' }
    );
  }

  const baseName = fileName ? fileName.replace(/\.[^/.]+$/, '') : 'استمارة مستوردة قابلة للتعديل';
  return {
    id: `form-${Date.now()}`,
    title: baseName,
    subtitle: 'استمارة مهيكلة قابلة للتعديل والاعتماد',
    categoryLabel: 'استمارة تقييم / بيانات',
    createdAt: new Date().toISOString().slice(0, 10),
    designChoice: previewDataUrl ? 'original' : 'changed',
    designPalette: 'classic-blue',
    originalPreviewDataUrl: previewDataUrl,
    sourceFileName: fileName,
    isLockedTemplate: false,
    fields,
    notes: '',
  };
}

/**
 * Generates grounded content for an editable form strictly from entered observations,
 * applies automatic linguistic correction before returning preview, and never invents data.
 */
export function generateGroundedFormContent(
  baseForm: EditableFormDocument,
  enteredNotesRaw: string
): {
  updatedForm: EditableFormDocument;
  fixesAppliedCount: number;
  warnings: string[];
} {
  const cleanedRaw = fixPunctuationAndSpacing(
    fixSpellingInText(cleanExtractedDocumentText(enteredNotesRaw || ''))
  );
  const warnings: string[] = [];
  let fixesAppliedCount = 0;

  if (!cleanedRaw) {
    warnings.push('لم يتم إدخال بيانات أو ملاحظات لتعبئة حقول الاستمارة.');
    return { updatedForm: baseForm, fixesAppliedCount: 0, warnings };
  }

  const dates = extractAllDates(cleanedRaw);
  const lines = cleanedRaw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const nextFields: FormFieldItem[] = baseForm.fields.map((fld, idx) => {
    // Only fill from matching label or entered lines; never invent unentered names/dates
    const escapedLbl = fld.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const directMatch = cleanedRaw.match(new RegExp(`${escapedLbl}\\s*[:\\-]\\s*([^\\n]+)`, 'i'));
    let nextVal = fld.value;

    if (directMatch && directMatch[1]) {
      nextVal = directMatch[1].trim();
    } else if (fld.type === 'date' && dates[0] && !fld.value.trim()) {
      nextVal = dates[0];
    } else if (fld.type === 'text' && !fld.value.trim() && lines[idx]) {
      nextVal = lines[idx].replace(/^[^:]{2,40}:\s*/, '').trim();
    }

    const fixedVal = fixPunctuationAndSpacing(fixSpellingInText(nextVal));
    if (fixedVal !== nextVal) fixesAppliedCount += 1;

    return {
      ...fld,
      value: fixedVal,
    };
  });

  const rawNotes = baseForm.notes.trim() ? `${baseForm.notes}\n${cleanedRaw}` : cleanedRaw;
  const fixedNotes = fixPunctuationAndSpacing(fixSpellingInText(rawNotes));
  if (fixedNotes !== rawNotes) fixesAppliedCount += 1;

  return {
    updatedForm: {
      ...baseForm,
      fields: nextFields,
      notes: fixedNotes,
    },
    fixesAppliedCount,
    warnings,
  };
}

export function saveAutosaveSnapshot(snapshot: AutosaveWorkspaceSnapshot): boolean {
  try {
    localStorage.setItem(AUTOSAVE_SNAPSHOT_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function loadAutosaveSnapshot(): AutosaveWorkspaceSnapshot | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AutosaveWorkspaceSnapshot;
  } catch {
    return null;
  }
}

export function loadCustomFormTemplates(): EditableFormDocument[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FORM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EditableFormDocument[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomFormTemplate(form: EditableFormDocument): EditableFormDocument[] {
  const existing = loadCustomFormTemplates();
  const lockedCopy: EditableFormDocument = { ...form, isLockedTemplate: true };
  const next = [lockedCopy, ...existing.filter((item) => item.id !== lockedCopy.id)];
  try {
    localStorage.setItem(CUSTOM_FORM_TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors cleanly
  }
  return next;
}

export function deleteCustomFormTemplate(id: string): EditableFormDocument[] {
  const existing = loadCustomFormTemplates();
  const next = existing.filter((item) => item.id !== id);
  try {
    localStorage.setItem(CUSTOM_FORM_TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
