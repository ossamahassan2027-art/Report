import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Edit3,
  FileUp,
  Loader2,
  RefreshCw,
  Replace,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ContentLengthMode,
  ContentToneStyle,
  DEFAULT_GENERATION_OPTIONS,
  GeneratedContentPreview,
  NewProjectConfig,
  SmartGenerationOptions,
} from '../types/projectWorkflow';
import { ReportData } from '../types/report';
import { prepareFileForExtraction } from '../utils/cvFileParser';
import { extractRawTextLocally } from '../utils/cvLocalParser';
import { generateGroundedContentFromRaw } from '../utils/projectContentEngine';

interface ProjectContentWorkspaceCardProps {
  open: boolean;
  onToggleOpen: () => void;
  rawContent: string;
  onChangeRawContent: (val: string) => void;
  projectConfig?: NewProjectConfig | null;
  currentReport: ReportData;
  buttonRadiusClass: string;
  onAcceptGeneratedContent: (preview: GeneratedContentPreview, sourceRaw: string) => void;
  onLivePreviewRawText: (rawText: string) => void;
  onNotify: (msg: string) => void;
}

export const ProjectContentWorkspaceCard: React.FC<ProjectContentWorkspaceCardProps> = ({
  open,
  onToggleOpen,
  rawContent,
  onChangeRawContent,
  projectConfig,
  currentReport,
  buttonRadiusClass,
  onAcceptGeneratedContent,
  onLivePreviewRawText,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [genOptions, setGenOptions] = useState<SmartGenerationOptions>(DEFAULT_GENERATION_OPTIONS);
  const [generatedPreview, setGeneratedPreview] = useState<GeneratedContentPreview | null>(null);
  const [editingResultManually, setEditingResultManually] = useState(false);

  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ percent: number; label: string } | null>(
    null
  );
  const [importError, setImportError] = useState('');

  const handlePasteFromClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        onNotify('الحافظة فارغة — انسخ نصاً أولاً ثم اضغط لصق');
        return;
      }
      const nextVal = rawContent.trim() ? `${rawContent.trim()}\n\n${clipText.trim()}` : clipText.trim();
      onChangeRawContent(nextVal);
      onLivePreviewRawText(nextVal);
      onNotify('تم لصق النص وعرضه فوراً في المعاينة ✓');
    } catch {
      textareaRef.current?.focus();
      onNotify('اضغط Ctrl+V داخل حقل المحتوى للصق النص مباشرة');
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError('');
    setImporting(true);
    setImportProgress({ percent: 12, label: `جاري قراءة الملف: ${file.name}` });

    try {
      const prepared = await prepareFileForExtraction(file);
      const extractedText = await extractRawTextLocally(prepared, (pct, label) => {
        setImportProgress({ percent: pct, label });
      });
      const cleanText = (extractedText || prepared.plainText || '').trim();
      if (!cleanText) {
        throw new Error('لم يتم العثور على نص قابل للاستخراج داخل الملف.');
      }
      onChangeRawContent(cleanText);
      onLivePreviewRawText(cleanText);
      const preview = generateGroundedContentFromRaw(
        cleanText,
        genOptions,
        projectConfig || undefined,
        currentReport
      );
      setGeneratedPreview(preview);
      setImportProgress(null);
      onNotify(`تم استيراد "${file.name}" وعرض المحتوى مع الحفاظ على القالب ✓`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر قراءة الملف المستورد';
      setImportError(msg);
      setImportProgress(null);
      onNotify(`خطأ في استيراد الملف: ${msg}`);
    } finally {
      setImporting(false);
    }
  };

  const handleClearContentOnly = () => {
    onChangeRawContent('');
    setGeneratedPreview(null);
    setImportError('');
    onNotify('تم مسح المحتوى مع الحفاظ الكامل على القالب المختار ✓');
  };

  const handleGenerateSmart = () => {
    const res = generateGroundedContentFromRaw(
      rawContent,
      genOptions,
      projectConfig || undefined,
      currentReport
    );
    setGeneratedPreview(res);
    setEditingResultManually(false);
    onNotify('تم توليد المحتوى الذكي من بياناتك فقط بدون اختراع أي معلومات ✓');
  };

  const updateGenOption = <K extends keyof SmartGenerationOptions>(
    key: K,
    val: SmartGenerationOptions[K]
  ) => {
    const next = { ...genOptions, [key]: val };
    setGenOptions(next);
    if (generatedPreview) {
      setGeneratedPreview(
        generateGroundedContentFromRaw(rawContent, next, projectConfig || undefined, currentReport)
      );
    }
  };

  return (
    <div
      dir="rtl"
      className={`no-print mb-4 bg-white border border-[#CBD5E1] shadow-xs overflow-hidden ${buttonRadiusClass}`}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        className="w-full px-4 py-2.5 bg-gradient-to-l from-[#EFF6FF] to-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-right cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#2563EB]" />
          <span className="font-editorial text-sm font-bold text-[#0F172A]">
            مساحة استيراد وكتابة المحتوى والتوليد الذكي المتقدم
          </span>
          {projectConfig && (
            <span className="px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E3A8A] text-[10.5px] font-bold">
              {projectConfig.projectType === 'report'
                ? 'تقرير'
                : projectConfig.projectType === 'certificate'
                ? 'شهادة'
                : projectConfig.projectType === 'evaluation'
                ? 'تقييم'
                : 'استمارة'}
              {projectConfig.showTitlePrefix ? ` · اللقب: ${projectConfig.titlePrefixText}` : ' · بدون لقب'}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB]">
          <span>{open ? 'طي الحقل' : 'فتح استيراد / لصق المحتوى'}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="p-4 space-y-3 text-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.doc,.pdf,.xlsx,.xls,.csv,.txt,image/*"
            onChange={handleFileImport}
            className="hidden"
          />

          {/* 3 Input Actions: Paste, Import File, Replace, Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className={`min-h-[36px] px-3 bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#93C5FD] text-[#1E3A8A] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>لصق نص منسوخ</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className={`min-h-[36px] px-3 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${buttonRadiusClass}`}
              >
                {importing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileUp className="w-3.5 h-3.5" />
                )}
                <span>استيراد ملف (Word / PDF / Excel / صورة / نص)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeRawContent('');
                  fileInputRef.current?.click();
                }}
                className={`min-h-[36px] px-3 bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              >
                <Replace className="w-3.5 h-3.5" />
                <span>استبدال المحتوى</span>
              </button>

              <button
                type="button"
                onClick={handleClearContentOnly}
                className={`min-h-[36px] px-3 bg-white hover:bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-bold inline-flex items-center gap-1.5 cursor-pointer ${buttonRadiusClass}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح المحتوى</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateSmart}
              className={`min-h-[38px] px-4 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer ${buttonRadiusClass}`}
            >
              <Sparkles className="w-4 h-4 text-[#FDE047]" />
              <span>توليد ذكي للمحتوى</span>
            </button>
          </div>

          {importProgress && (
            <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] space-y-1">
              <div className="flex items-center justify-between font-bold text-[#1E3A8A]">
                <span>{importProgress.label}</span>
                <span className="tabular-nums-ar">{importProgress.percent}%</span>
              </div>
              <div className="w-full h-1.5 bg-white rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] transition-all"
                  style={{ width: `${importProgress.percent}%` }}
                />
              </div>
            </div>
          )}

          {importError && (
            <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-semibold">
              {importError}
            </div>
          )}

          {/* Large Content Field */}
          <div>
            <textarea
              ref={textareaRef}
              rows={5}
              value={rawContent}
              onChange={(e) => {
                onChangeRawContent(e.target.value);
              }}
              onBlur={() => {
                if (rawContent.trim()) {
                  onLivePreviewRawText(rawContent);
                }
              }}
              placeholder="اكتب المحتوى هنا يدوياً، أو الصق نصاً منسوخاً، أو استورد ملف Word / PDF / Excel / صورة...&#10;مثال:&#10;الاسم: أحمد محمود&#10;التاريخ: 2026/11/28&#10;الوظيفة: أخصائي تخاطب&#10;التفاصيل والملاحظات..."
              className={`w-full min-h-[130px] p-3 bg-[#F8FAFC] focus:bg-white border border-[#CBD5E1] focus:border-[#2563EB] outline-none leading-relaxed text-[#0F172A] ${buttonRadiusClass}`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-[11px] text-[#64748B]">
              <span>
                لا يتم تأليف أي أسماء أو تواريخ أو وظائف غير موجودة في بياناتك المدخلة أعلاه.
              </span>
              <button
                type="button"
                onClick={() => onLivePreviewRawText(rawContent)}
                className="font-bold text-[#2563EB] hover:underline cursor-pointer"
              >
                تحديث المعاينة الحية فوراً ↻
              </button>
            </div>
          </div>

          {/* Grounded Smart Generator Output & Controls */}
          {generatedPreview && (
            <div className="border border-[#DDD6FE] bg-[#F5F3FF]/60 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-[#5B21B6] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>نتيجة التوليد الذكي المنظمة (مستندة لبياناتك فقط)</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleGenerateSmart}
                    className={`min-h-[32px] px-2.5 bg-white border border-[#C4B5FD] text-[#5B21B6] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة توليد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingResultManually((v) => !v)}
                    className={`min-h-[32px] px-2.5 bg-white border border-[#CBD5E1] text-[#334155] font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{editingResultManually ? 'إنهاء التعديل اليدوي' : 'تعديل النتيجة يدوياً'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAcceptGeneratedContent(generatedPreview, rawContent)}
                    className={`min-h-[32px] px-3.5 bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1 cursor-pointer ${buttonRadiusClass}`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>قبول النتيجة وتحديث المعاينة</span>
                  </button>
                </div>
              </div>

              {/* Refinement Controls: Tone, Length, Paragraphs, Elements */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-white p-2.5 rounded-lg border border-[#E9D5FF]">
                <div className="space-y-1.5">
                  <div className="font-bold text-[#334155] text-[11px]">الأسلوب والطول:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['formal', 'رسمي'],
                        ['very-formal', 'رسمي جداً'],
                        ['simplified', 'مبسط'],
                      ] as Array<[ContentToneStyle, string]>
                    ).map(([tId, lbl]) => (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => updateGenOption('tone', tId)}
                        className={`px-2 py-1 text-[11px] border font-bold cursor-pointer ${buttonRadiusClass}`}
                        style={{
                          backgroundColor: genOptions.tone === tId ? '#7C3AED' : '#F8FAFC',
                          color: genOptions.tone === tId ? '#FFFFFF' : '#334155',
                          borderColor: genOptions.tone === tId ? '#7C3AED' : '#CBD5E1',
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                    <span className="mx-1 text-[#CBD5E1]">|</span>
                    {(
                      [
                        ['short', 'مختصر'],
                        ['medium', 'متوسط'],
                        ['detailed', 'مفصل'],
                      ] as Array<[ContentLengthMode, string]>
                    ).map(([lId, lbl]) => (
                      <button
                        key={lId}
                        type="button"
                        onClick={() => updateGenOption('length', lId)}
                        className={`px-2 py-1 text-[11px] border font-bold cursor-pointer ${buttonRadiusClass}`}
                        style={{
                          backgroundColor: genOptions.length === lId ? '#1E3A8A' : '#F8FAFC',
                          color: genOptions.length === lId ? '#FFFFFF' : '#334155',
                          borderColor: genOptions.length === lId ? '#1E3A8A' : '#CBD5E1',
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-[#334155] text-[11px]">إضافة فقرات وعناصر:</div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    {(
                      [
                        ['includeIntro', 'مقدمة'],
                        ['includeDetails', 'تفاصيل'],
                        ['includeConclusion', 'خاتمة'],
                        ['includeRecommendations', 'توصيات'],
                        ['includeTable', 'جدول'],
                        ['includeList', 'قائمة'],
                        ['includeSignature', 'توقيع'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <label key={k} className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(genOptions[k])}
                          onChange={(e) => updateGenOption(k, e.target.checked)}
                          className="accent-[#7C3AED]"
                        />
                        <span>{lbl}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Warnings / Extracted Facts */}
              {(generatedPreview.extractedFactsSummary.length > 0 ||
                generatedPreview.missingWarnings.length > 0) && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {generatedPreview.extractedFactsSummary.map((fact, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-semibold"
                    >
                      {fact}
                    </span>
                  ))}
                  {generatedPreview.missingWarnings.map((warn, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]"
                    >
                      {warn}
                    </span>
                  ))}
                </div>
              )}

              {/* Generated Result Preview / Manual Edit */}
              {editingResultManually ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white p-3 rounded-lg border border-[#CBD5E1]">
                  <div>
                    <label className="block font-bold mb-1">العنوان</label>
                    <input
                      type="text"
                      value={generatedPreview.title}
                      onChange={(e) =>
                        setGeneratedPreview((p) => (p ? { ...p, title: e.target.value } : p))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">الاسم</label>
                    <input
                      type="text"
                      value={generatedPreview.childName}
                      onChange={(e) =>
                        setGeneratedPreview((p) => (p ? { ...p, childName: e.target.value } : p))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">المقدمة</label>
                    <textarea
                      rows={2}
                      value={generatedPreview.introParagraph}
                      onChange={(e) =>
                        setGeneratedPreview((p) =>
                          p ? { ...p, introParagraph: e.target.value } : p
                        )
                      }
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">التفاصيل</label>
                    <textarea
                      rows={2}
                      value={generatedPreview.detailsParagraph}
                      onChange={(e) =>
                        setGeneratedPreview((p) =>
                          p ? { ...p, detailsParagraph: e.target.value } : p
                        )
                      }
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded"
                    />
                  </div>
                </div>
              ) : (
                <div className="bg-white p-3 rounded-lg border border-[#E2E8F0] space-y-1.5 text-[11.5px] leading-relaxed">
                  <div className="font-bold text-[#1E3A8A] text-sm">{generatedPreview.title}</div>
                  <div>
                    <strong>الاسم:</strong>{' '}
                    {generatedPreview.childTitlePrefix ? `${generatedPreview.childTitlePrefix} ` : ''}
                    {generatedPreview.childName} · <strong>التاريخ:</strong>{' '}
                    {generatedPreview.reportDate}
                  </div>
                  {generatedPreview.introParagraph && (
                    <p className="text-[#1E293B]">{generatedPreview.introParagraph}</p>
                  )}
                  {generatedPreview.detailsParagraph && (
                    <p className="text-[#334155]">{generatedPreview.detailsParagraph}</p>
                  )}
                  {generatedPreview.listItems.length > 0 && (
                    <ul className="list-disc pr-5 text-[#334155]">
                      {generatedPreview.listItems.map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ul>
                  )}
                  {generatedPreview.conclusionParagraph && (
                    <p className="text-[#475569] italic">{generatedPreview.conclusionParagraph}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
