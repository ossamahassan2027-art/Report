import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Palette,
  Sparkles,
  SpellCheck,
  Tag,
  X,
} from 'lucide-react';
import {
  DEFAULT_NEW_PROJECT_CONFIG,
  NewProjectConfig,
  ProjectDesignMode,
  ProjectExportPreference,
  ProjectLogosMode,
  ProjectTemplateMode,
  ProjectWorkflowType,
} from '../types/projectWorkflow';

interface NewProjectSetupModalProps {
  open: boolean;
  initialType?: ProjectWorkflowType;
  hasImportedLogos: boolean;
  buttonRadiusClass: string;
  onClose: () => void;
  onOpenImportLogos: () => void;
  onStartProject: (config: NewProjectConfig) => void;
}

export const NewProjectSetupModal: React.FC<NewProjectSetupModalProps> = ({
  open,
  initialType,
  hasImportedLogos,
  buttonRadiusClass,
  onClose,
  onOpenImportLogos,
  onStartProject,
}) => {
  const [config, setConfig] = useState<NewProjectConfig>(DEFAULT_NEW_PROJECT_CONFIG);

  useEffect(() => {
    if (!open) return;
    setConfig((prev) => ({
      ...DEFAULT_NEW_PROJECT_CONFIG,
      projectType: initialType || prev.projectType || 'report',
      logosMode: hasImportedLogos ? 'imported' : 'none',
    }));
  }, [open, initialType, hasImportedLogos]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const projectTypes: Array<{ id: ProjectWorkflowType; label: string; icon: React.ReactNode }> = [
    { id: 'report', label: 'تقرير', icon: <FileText className="w-4 h-4" /> },
    { id: 'certificate', label: 'شهادة / إفادة', icon: <Award className="w-4 h-4" /> },
    { id: 'evaluation', label: 'تقييم حالة', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'form', label: 'استمارة', icon: <FileSpreadsheet className="w-4 h-4" /> },
  ];

  const templateModes: Array<{ id: ProjectTemplateMode; label: string; desc: string }> = [
    { id: 'fixed', label: 'قالب ثابت', desc: 'يحافظ على الهيكل الثابت دون تغيير' },
    { id: 'smart', label: 'قالب ذكي', desc: 'يتكيف تلقائياً مع طول المحتوى المدخل' },
    { id: 'custom', label: 'قالب مخصص', desc: 'تعديل حر كامل لكافة الأجزاء' },
  ];

  const logoModes: Array<{ id: ProjectLogosMode; label: string }> = [
    { id: 'imported', label: 'استخدام الشعارات المستوردة' },
    { id: 'none', label: 'بدون شعارات' },
    { id: 'import-new', label: 'استيراد جديد' },
  ];

  const designModes: Array<{ id: ProjectDesignMode; label: string }> = [
    { id: 'fixed', label: 'تصميم ثابت' },
    { id: 'smart-suggested', label: 'تصميم ذكي مقترح' },
  ];

  const exportFormats: Array<{ id: ProjectExportPreference; label: string }> = [
    { id: 'pdf', label: 'PDF' },
    { id: 'word', label: 'Word' },
    { id: 'excel', label: 'Excel' },
    { id: 'png', label: 'صورة PNG' },
    { id: 'jpg', label: 'صورة JPG' },
  ];

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-setup-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FBF9F5] border border-[#CBD5E1] rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-l from-[#0F172A] to-[#1E3A8A] text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h2 id="new-project-setup-title" className="font-editorial text-lg font-bold">
                إعداد المشروع الجديد الذكي (قبل البدء)
              </h2>
              <p className="text-[11px] text-[#DBEAFE]">
                تُطبق هذه الاختيارات على المشروع الجديد فقط دون المساس بأي مشاريع أو تقارير قديمة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-white cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Optional Project Name */}
          <div>
            <label className="block font-bold text-[#0F172A] mb-1.5">
              عنوان / اسم المشروع الاختياري
            </label>
            <input
              type="text"
              value={config.projectTitle || ''}
              onChange={(e) => setConfig((p) => ({ ...p, projectTitle: e.target.value }))}
              placeholder="مثال: تقرير متابعة حالة — أو اتركه ليُستخرج من المحتوى"
              className={`w-full min-h-[38px] px-3 bg-white border border-[#CBD5E1] text-[#0F172A] ${buttonRadiusClass}`}
            />
          </div>

          {/* 1. Project Type */}
          <div>
            <div className="font-bold text-[#0F172A] mb-1.5">1. نوع المشروع</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {projectTypes.map((pt) => {
                const active = config.projectType === pt.id;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, projectType: pt.id }))}
                    className={`min-h-[42px] px-3 py-2 border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${buttonRadiusClass}`}
                    style={{
                      backgroundColor: active ? '#1E3A8A' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#1E293B',
                      borderColor: active ? '#1E3A8A' : '#CBD5E1',
                    }}
                  >
                    {pt.icon}
                    <span>{pt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Template Mode */}
          <div>
            <div className="font-bold text-[#0F172A] mb-1.5">2. القالب</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {templateModes.map((tm) => {
                const active = config.templateMode === tm.id;
                return (
                  <button
                    key={tm.id}
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, templateMode: tm.id }))}
                    className={`p-2.5 border text-right cursor-pointer transition-colors ${buttonRadiusClass}`}
                    style={{
                      backgroundColor: active ? '#EFF6FF' : '#FFFFFF',
                      borderColor: active ? '#2563EB' : '#CBD5E1',
                    }}
                  >
                    <div className="font-bold text-[#0F172A] flex items-center justify-between">
                      <span>{tm.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{tm.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Title Prefix */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#7C3AED]" />
                <span>3. اللقب بجانب الاسم</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, showTitlePrefix: true }))}
                  className={`min-h-[32px] px-3 border font-bold cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: config.showTitlePrefix ? '#7C3AED' : '#F8FAFC',
                    color: config.showTitlePrefix ? '#FFFFFF' : '#334155',
                    borderColor: config.showTitlePrefix ? '#7C3AED' : '#CBD5E1',
                  }}
                >
                  يظهر بجانب الاسم
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, showTitlePrefix: false }))}
                  className={`min-h-[32px] px-3 border font-bold cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: !config.showTitlePrefix ? '#475569' : '#F8FAFC',
                    color: !config.showTitlePrefix ? '#FFFFFF' : '#334155',
                    borderColor: !config.showTitlePrefix ? '#475569' : '#CBD5E1',
                  }}
                >
                  لا يظهر
                </button>
              </div>
            </div>
            {config.showTitlePrefix && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] text-[#64748B]">اللقب المقترح:</span>
                {['السيد /', 'الأستاذ /', 'الطالب /', 'د. /', 'أ/'].map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, titlePrefixText: pref }))}
                    className={`px-2 py-1 text-[11px] border font-semibold cursor-pointer ${buttonRadiusClass}`}
                    style={{
                      backgroundColor: config.titlePrefixText === pref ? '#F3E8FF' : '#F8FAFC',
                      borderColor: config.titlePrefixText === pref ? '#7C3AED' : '#CBD5E1',
                      color: config.titlePrefixText === pref ? '#5B21B6' : '#334155',
                    }}
                  >
                    {pref}
                  </button>
                ))}
                <input
                  type="text"
                  value={config.titlePrefixText}
                  onChange={(e) => setConfig((p) => ({ ...p, titlePrefixText: e.target.value }))}
                  placeholder="أو اكتب لقباً مخصصاً..."
                  className={`flex-1 min-w-[120px] min-h-[30px] px-2 border border-[#CBD5E1] text-[11px] ${buttonRadiusClass}`}
                />
              </div>
            )}
          </div>

          {/* 4. Logos */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2">
            <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-[#2563EB]" />
              <span>4. الشعارات</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {logoModes.map((lm) => {
                const active = config.logosMode === lm.id;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      setConfig((p) => ({ ...p, logosMode: lm.id }));
                      if (lm.id === 'import-new') {
                        onOpenImportLogos();
                      }
                    }}
                    className={`min-h-[38px] px-3 border font-bold cursor-pointer ${buttonRadiusClass}`}
                    style={{
                      backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                      color: active ? '#1E3A8A' : '#334155',
                      borderColor: active ? '#2563EB' : '#CBD5E1',
                    }}
                  >
                    {lm.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 & 6. Linguistic & Design */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <SpellCheck className="w-4 h-4 text-[#059669]" />
                <span>5. اللغة والتدقيق</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, linguisticAudit: true }))}
                  className={`min-h-[36px] px-2 border font-bold cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: config.linguisticAudit ? '#ECFDF5' : '#F8FAFC',
                    color: config.linguisticAudit ? '#065F46' : '#334155',
                    borderColor: config.linguisticAudit ? '#059669' : '#CBD5E1',
                  }}
                >
                  تدقيق لغوي تلقائي
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, linguisticAudit: false }))}
                  className={`min-h-[36px] px-2 border font-bold cursor-pointer ${buttonRadiusClass}`}
                  style={{
                    backgroundColor: !config.linguisticAudit ? '#475569' : '#F8FAFC',
                    color: !config.linguisticAudit ? '#FFFFFF' : '#334155',
                    borderColor: !config.linguisticAudit ? '#475569' : '#CBD5E1',
                  }}
                >
                  بدون تدقيق
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#D97706]" />
                <span>6. التصميم</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {designModes.map((dm) => {
                  const active = config.designMode === dm.id;
                  return (
                    <button
                      key={dm.id}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, designMode: dm.id }))}
                      className={`min-h-[36px] px-2 border font-bold cursor-pointer ${buttonRadiusClass}`}
                      style={{
                        backgroundColor: active ? '#FFFBEB' : '#F8FAFC',
                        color: active ? '#92400E' : '#334155',
                        borderColor: active ? '#D97706' : '#CBD5E1',
                      }}
                    >
                      {dm.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 7. Preferred Export */}
          <div>
            <div className="font-bold text-[#0F172A] mb-1.5">7. التصدير المفضل لهذا المشروع</div>
            <div className="flex flex-wrap gap-2">
              {exportFormats.map((ef) => {
                const active = config.preferredExport === ef.id;
                return (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, preferredExport: ef.id }))}
                    className={`min-h-[36px] px-3.5 border font-bold cursor-pointer ${buttonRadiusClass}`}
                    style={{
                      backgroundColor: active ? '#0F172A' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#334155',
                      borderColor: active ? '#0F172A' : '#CBD5E1',
                    }}
                  >
                    {ef.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Confirm / Cancel Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className={`min-h-[42px] px-5 border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] font-bold text-[#334155] cursor-pointer ${buttonRadiusClass}`}
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => onStartProject(config)}
              className={`min-h-[42px] px-6 bg-[#1E3A8A] hover:bg-[#172E6E] text-white font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer ${buttonRadiusClass}`}
            >
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              <span>ابدأ المشروع الآن</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
