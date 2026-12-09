import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Save,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { ReadinessGauge } from '../components/ReadinessGauge';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import type { StudentProfile } from '../types';

const ROLES = [
  'Python Developer',
  'Software Engineer',
  'Java Developer',
  'Data Analyst',
  'Machine Learning Engineer',
  'AI Engineer',
  'Backend Developer',
];

function ConfidenceBadge({ score }: { score: number }) {
  if (score <= 0) {
    return (
      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
        Missing / Unknown
      </span>
    );
  }
  const pct = Math.round(score * 100);
  return (
    <span
      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
        pct >= 85
          ? 'bg-emerald-500/15 text-emerald-400'
          : 'bg-cyan-500/15 text-cyan-400'
      }`}
    >
      {pct}% conf
    </span>
  );
}

export const ResumePage: React.FC = () => {
  const { student, resumeStrength, setStudentState, refreshAll, pushToast, loadDemoStudent } =
    useAppContext();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rawText, setRawText] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [newProject, setNewProject] = useState('');
  const [newInternship, setNewInternship] = useState('');
  const [newCert, setNewCert] = useState('');

  const [form, setForm] = useState<StudentProfile>({
    name: null,
    email: null,
    degree: null,
    branch: null,
    cgpa: null,
    backlogs: null,
    skills: [],
    projects: [],
    internships: [],
    certifications: [],
    preferred_role: 'Python Developer',
    extraction_mode: 'manual',
    confidence_scores: {
      name: 0,
      degree: 0,
      branch: 0,
      cgpa: 0,
      backlogs: 0,
      skills: 0,
      projects: 0,
      internships: 0,
      certifications: 0,
    },
    is_verified: false,
    is_demo: false,
  });

  useEffect(() => {
    if (student) {
      setForm(student);
      if (student.raw_text_preview) setRawText(student.raw_text_preview);
    }
  }, [student]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
  };

  const handleExtractPdf = async () => {
    if (!selectedFile) {
      pushToast({
        type: 'warning',
        title: 'No PDF Selected',
        description: 'Choose or drag-and-drop a PDF resume file first.',
      });
      return;
    }
    setExtracting(true);
    try {
      const res = await api.uploadResume(selectedFile, form.preferred_role || 'Python Developer');
      setForm(res.student_profile);
      setRawText(res.raw_text);
      setStudentState(res.student_profile, res.resume_strength);
      await refreshAll();
      pushToast({
        type: 'success',
        title: `Extracted ${res.filename}`,
        description: `${res.page_count} page(s), ${res.char_count} chars via ${res.extraction_mode}. Review & verify below.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'PDF Extraction Failed',
        description: err instanceof Error ? err.message : 'Unable to parse PDF.',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const res = await api.updateStudent(form);
      setForm(res.student);
      setStudentState(res.student, res.resume_strength);
      await refreshAll();
      pushToast({
        type: 'success',
        title: 'Verified Profile Saved',
        description: 'SQLite profile updated. Eligibility & Skill Gap pages now reflect your edits.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Save Failed',
        description: err instanceof Error ? err.message : 'Check field formats and retry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const addChip = (
    field: 'skills' | 'projects' | 'internships' | 'certifications',
    value: string,
    clear: () => void,
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (!form[field].some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setForm((prev) => ({ ...prev, [field]: [...prev[field], trimmed] }));
    }
    clear();
  };

  const removeChip = (
    field: 'skills' | 'projects' | 'internships' | 'certifications',
    idx: number,
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Upload Card */}
        <div className="glass-card p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                PDF Resume Upload & Agent Extraction
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PyMuPDF extracts text locally; missing fields remain unknown until you verify them.
              </p>
            </div>
            <button onClick={() => void loadDemoStudent()} className="btn-secondary text-xs">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              Load Demo Student
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragActive
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-slate-300 bg-slate-50/70 dark:border-white/15 dark:bg-white/[0.02]'
            }`}
          >
            <UploadCloud className="h-10 w-10 text-cyan-400" />
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              Drag & drop your resume PDF here
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Text-based PDF up to 10 MB • Sample file available at{' '}
              <span className="font-mono">backend/data/sample_resume_arun.pdf</span>
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary text-xs"
              >
                Browse Files
              </button>
              <button
                type="button"
                onClick={() => void handleExtractPdf()}
                disabled={extracting || !selectedFile}
                className="btn-primary text-xs"
              >
                {extracting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Extracting Resume...
                  </>
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5" />
                    Extract Resume
                  </>
                )}
              </button>
            </div>

            {selectedFile && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-xs text-cyan-300">
                <FileText className="h-3.5 w-3.5" />
                {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
              </div>
            )}
          </div>

          {rawText && (
            <div className="mt-4">
              <p className="mb-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Extracted Raw Text Preview
              </p>
              <pre className="max-h-36 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-slate-300">
                {rawText}
              </pre>
            </div>
          )}
        </div>

        {/* Resume Strength Score */}
        <div className="glass-card p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="h-4 w-4 text-violet-400" />
                Resume Strength Score
              </h3>
              {resumeStrength && (
                <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-violet-400">
                  {resumeStrength.tier}
                </span>
              )}
            </div>

            <div className="my-4 flex justify-center">
              <ReadinessGauge
                score={resumeStrength?.score ?? 0}
                label="Strength Index"
                sublabel="Academics + Skills + Projects"
                size={136}
              />
            </div>

            {resumeStrength?.tips && resumeStrength.tips.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Specific Improvement Tips
                </p>
                {resumeStrength.tips.map((tip, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs dark:border-white/[0.06] dark:bg-white/[0.02]"
                  >
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        tip.impact === 'high' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <span className="text-slate-700 dark:text-slate-300">{tip.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Editable Structured Profile */}
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Structured Student Profile (Review & Verify)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Correct any missing or ambiguous fields before saving to SQLite.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSaveProfile()}
            disabled={saving}
            className="btn-primary text-xs"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Verified Profile
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Full Name
              </label>
              <ConfidenceBadge score={form.confidence_scores.name} />
            </div>
            <input
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value || null })}
              placeholder="Unknown — enter name"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Degree
              </label>
              <ConfidenceBadge score={form.confidence_scores.degree} />
            </div>
            <input
              value={form.degree ?? ''}
              onChange={(e) => setForm({ ...form, degree: e.target.value || null })}
              placeholder="e.g. BE / B.Tech"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Branch / Specialization
              </label>
              <ConfidenceBadge score={form.confidence_scores.branch} />
            </div>
            <input
              value={form.branch ?? ''}
              onChange={(e) => setForm({ ...form, branch: e.target.value || null })}
              placeholder="e.g. Artificial Intelligence and Data Science"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                CGPA (0 - 10)
              </label>
              <ConfidenceBadge score={form.confidence_scores.cgpa} />
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              max="10"
              value={form.cgpa ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  cgpa: e.target.value === '' ? null : parseFloat(e.target.value),
                })
              }
              placeholder="Unknown — enter CGPA"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Active Backlogs
              </label>
              <ConfidenceBadge score={form.confidence_scores.backlogs} />
            </div>
            <input
              type="number"
              min="0"
              max="50"
              value={form.backlogs ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  backlogs: e.target.value === '' ? null : parseInt(e.target.value, 10),
                })
              }
              placeholder="Unknown — enter backlogs"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Preferred Target Role
              </label>
              {form.is_verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </span>
              )}
            </div>
            <select
              value={form.preferred_role || 'Python Developer'}
              onChange={(e) => setForm({ ...form, preferred_role: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Chip Lists */}
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {(
            [
              {
                key: 'skills',
                label: 'Technical Skills',
                placeholder: 'Add skill (e.g. DSA, Docker)',
                val: newSkill,
                setVal: setNewSkill,
                conf: form.confidence_scores.skills,
              },
              {
                key: 'projects',
                label: 'Projects',
                placeholder: 'Add project title',
                val: newProject,
                setVal: setNewProject,
                conf: form.confidence_scores.projects,
              },
              {
                key: 'internships',
                label: 'Internships',
                placeholder: 'Add internship role/company',
                val: newInternship,
                setVal: setNewInternship,
                conf: form.confidence_scores.internships,
              },
              {
                key: 'certifications',
                label: 'Certifications',
                placeholder: 'Add certification',
                val: newCert,
                setVal: setNewCert,
                conf: form.confidence_scores.certifications,
              },
            ] as const
          ).map((sec) => (
            <div
              key={sec.key}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-white/[0.02]"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {sec.label}
                </span>
                <ConfidenceBadge score={sec.conf} />
              </div>
              <div className="flex flex-wrap gap-1.5 min-h-[32px]">
                {form[sec.key].length === 0 ? (
                  <span className="text-xs italic text-slate-400">None extracted</span>
                ) : (
                  form[sec.key].map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-200"
                    >
                      {item}
                      <button
                        type="button"
                        onClick={() => removeChip(sec.key, idx)}
                        className="hover:text-rose-400"
                        aria-label={`Remove ${item}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={sec.val}
                  onChange={(e) => sec.setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addChip(sec.key, sec.val, () => sec.setVal(''));
                    }
                  }}
                  placeholder={sec.placeholder}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => addChip(sec.key, sec.val, () => sec.setVal(''))}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
