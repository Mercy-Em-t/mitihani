import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Copy,
  Edit3,
  FileJson,
  Layers,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MathContent, type ClassroomCohort } from '../core-engine/index.ts';
import {
  cloneCmsExamination,
  createCmsBook,
  createCmsExamination,
  createCmsTopic,
  fetchCmsBooks,
  fetchCmsExaminationDetail,
  fetchCmsExaminations,
  fetchStudyTopics,
  scheduleCmsWindow,
  updateCmsExamination,
  updateCmsTopic,
  type CmsBookItem,
  type CmsExaminationSummary,
  type CmsQuestionDraft,
  type StudyTopicItem,
} from '../../src/lib/api.ts';

interface CmsStudioProps {
  token: string;
  classrooms: ClassroomCohort[];
  onDataChanged: () => Promise<void>;
}

function emptyMcqQuestion(): CmsQuestionDraft {
  return {
    questionType: 'mcq',
    topic: 'Commercial Arithmetic',
    prompt: '',
    marks: 1,
    explanation: '',
    options: [
      { optionId: 'a', text: '', isCorrect: true, rationale: '' },
      { optionId: 'b', text: '', isCorrect: false, rationale: '' },
      { optionId: 'c', text: '', isCorrect: false, rationale: '' },
      { optionId: 'd', text: '', isCorrect: false, rationale: '' },
    ],
  };
}

function emptyStructuredQuestion(): CmsQuestionDraft {
  return {
    questionType: 'structured',
    topic: 'Cell Physiology',
    prompt: '',
    marks: 3,
    modelAnswer: '',
    explanation: '',
  };
}

export function CmsStudio({ token, classrooms, onDataChanged }: CmsStudioProps) {
  const [subTab, setSubTab] = useState<'exams' | 'topics' | 'books'>('exams');
  const [exams, setExams] = useState<CmsExaminationSummary[]>([]);
  const [topics, setTopics] = useState<StudyTopicItem[]>([]);
  const [books, setBooks] = useState<CmsBookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Exam builder modal / panel state
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examCode, setExamCode] = useState('');
  const [examLevel, setExamLevel] = useState<'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA'>('KCSE');
  const [examSubject, setExamSubject] = useState('Mathematics');
  const [examDescription, setExamDescription] = useState('');
  const [examDuration, setExamDuration] = useState(30);
  const [examClassroomId, setExamClassroomId] = useState<string>('');
  const [examBookId, setExamBookId] = useState<string>('');
  const [examIsPublic, setExamIsPublic] = useState(false);
  const [questions, setQuestions] = useState<CmsQuestionDraft[]>([emptyMcqQuestion()]);
  const [savingExam, setSavingExam] = useState(false);

  // Bulk JSON import modal
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');

  // Schedule Window modal
  const [windowTargetExam, setWindowTargetExam] = useState<CmsExaminationSummary | null>(null);
  const [winTitle, setWinTitle] = useState('');
  const [winClassroomId, setWinClassroomId] = useState('');
  const [winMinutes, setWinMinutes] = useState(45);
  const [winPolicy, setWinPolicy] = useState<
    'manual_teacher' | 'after_window' | 'immediate_effort_gated' | 'score_only'
  >('manual_teacher');

  // Study Topic form state
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [topicSlug, setTopicSlug] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicLevel, setTopicLevel] = useState<'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA'>('KCSE');
  const [topicSubject, setTopicSubject] = useState('Mathematics');
  const [topicSummary, setTopicSummary] = useState('');
  const [topicKeyPointsText, setTopicKeyPointsText] = useState('');
  const [topicTrapsText, setTopicTrapsText] = useState('');

  // Book form state
  const [bookTitle, setBookTitle] = useState('');
  const [bookLevel, setBookLevel] = useState<'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA'>('KCSE');
  const [bookSubject, setBookSubject] = useState('Mathematics');
  const [bookPriceKes, setBookPriceKes] = useState(250);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [exRes, topRes, bkRes] = await Promise.all([
        fetchCmsExaminations(token),
        fetchStudyTopics(),
        fetchCmsBooks(token),
      ]);
      setExams(exRes.examinations);
      setTopics(topRes.topics);
      setBooks(bkRes.books);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load CMS content');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openNewExam = () => {
    setEditingExamId(null);
    setExamTitle('');
    setExamCode('');
    setExamLevel('KCSE');
    setExamSubject('Mathematics');
    setExamDescription('Live curriculum paper managed in Mtihani CMS.');
    setExamDuration(30);
    setExamClassroomId(classrooms[0]?.id ?? '');
    setExamBookId('');
    setExamIsPublic(false);
    setQuestions([emptyMcqQuestion()]);
    setErrorMsg(null);
    setBuilderOpen(true);
  };

  const openEditExam = async (summary: CmsExaminationSummary) => {
    setErrorMsg(null);
    try {
      const { examination } = await fetchCmsExaminationDetail(token, summary.id);
      setEditingExamId(examination.id);
      setExamTitle(examination.title);
      setExamCode(examination.code);
      setExamLevel(examination.level);
      setExamSubject(examination.subject);
      setExamDescription(examination.description);
      setExamDuration(examination.durationMinutes);
      setExamClassroomId(examination.classroomId ?? '');
      setExamBookId(examination.bookId ?? '');
      setExamIsPublic(examination.isPublicPractice);
      setQuestions(
        examination.questions.map((q) => ({
          questionType: q.questionType,
          topic: q.topic,
          prompt: q.prompt,
          marks: q.marks,
          explanation: q.explanation,
          modelAnswer: q.modelAnswer,
          markingPoints: q.markingPoints,
          options: q.options,
        }))
      );
      setBuilderOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open exam draft');
    }
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExam(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const payload = {
        title: examTitle.trim(),
        code: examCode.trim() || undefined,
        level: examLevel,
        subject: examSubject.trim(),
        description: examDescription.trim(),
        durationMinutes: Number(examDuration),
        classroomId: examClassroomId || null,
        bookId: examBookId || null,
        isPublicPractice: examIsPublic,
        questions,
      };
      if (editingExamId) {
        await updateCmsExamination(token, editingExamId, payload);
        setStatusMsg(`Updated "${examTitle}" in database.`);
      } else {
        const res = await createCmsExamination(token, payload);
        setStatusMsg(
          `Saved "${res.examination.title}" (${res.examination.examCode}) with ${res.examination.questionCount} question(s) to database.`
        );
      }
      setBuilderOpen(false);
      await loadAll();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save examination');
    } finally {
      setSavingExam(false);
    }
  };

  const handleCloneExam = async (examId: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await cloneCmsExamination(token, examId);
      setStatusMsg(`Cloned editable draft: ${res.examination.title} (${res.examination.examCode}).`);
      await loadAll();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clone exam');
    }
  };

  const handleImportJson = () => {
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(jsonInput);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Paste a non-empty JSON array of question objects.');
      }
      setQuestions(parsed as CmsQuestionDraft[]);
      setJsonModalOpen(false);
      setJsonInput('');
      setStatusMsg(`Imported ${parsed.length} question(s) into the draft editor.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON format');
    }
  };

  const handleScheduleWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!windowTargetExam) return;
    setErrorMsg(null);
    try {
      const start = new Date();
      const end = new Date(start.getTime() + winMinutes * 60 * 1000);
      await scheduleCmsWindow(token, windowTargetExam.id, {
        title: winTitle.trim() || `${windowTargetExam.title} Live Sitting`,
        classroomId: winClassroomId || classrooms[0]?.id || '',
        windowStartAt: start.toISOString(),
        windowEndAt: end.toISOString(),
        releasePolicy: winPolicy,
      });
      setStatusMsg(`Scheduled collective exam window for "${windowTargetExam.title}".`);
      setWindowTargetExam(null);
      await loadAll();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to schedule window');
    }
  };

  const handleSaveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const payload = {
        slug: topicSlug.trim().toLowerCase(),
        title: topicTitle.trim(),
        level: topicLevel,
        subject: topicSubject.trim(),
        summary: topicSummary.trim(),
        keyPoints: topicKeyPointsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        examTraps: topicTrapsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingTopicId) {
        await updateCmsTopic(token, editingTopicId, payload);
        setStatusMsg(`Updated study topic "${payload.title}".`);
      } else {
        await createCmsTopic(token, payload);
        setStatusMsg(`Created study topic "${payload.title}".`);
      }
      setEditingTopicId(null);
      setTopicSlug('');
      setTopicTitle('');
      setTopicSummary('');
      setTopicKeyPointsText('');
      setTopicTrapsText('');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save study topic');
    }
  };

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await createCmsBook(token, {
        title: bookTitle.trim(),
        level: bookLevel,
        subject: bookSubject.trim(),
        priceKes: Number(bookPriceKes),
      });
      setStatusMsg(`Published revision book "${res.book.title}" (KES ${res.book.priceKes}).`);
      setBookTitle('');
      await loadAll();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create book');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 shadow-[4px_4px_0px_#14181F] sm:flex-row sm:items-center">
        <div>
          <p className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
            Content Management System • Database Persisted
          </p>
          <h2 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
            Author Exams, Study Topics &amp; Revision Books
          </h2>
          <p className="mt-1 text-xs text-[#434B56]">
            Exams with submitted student scripts are snapshot-locked against destructive edits — use{' '}
            <strong>Clone Draft</strong> to iterate safely.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#14181F]/20 bg-[#F7F4EC] p-1">
          {(
            [
              { id: 'exams', label: `Examinations (${exams.length})`, icon: Layers },
              { id: 'topics', label: `Study Topics (${topics.length})`, icon: Sparkles },
              { id: 'books', label: `Books (${books.length})`, icon: BookOpen },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  subTab === t.id ? 'bg-[#14181F] text-[#FFFDF8]' : 'text-[#434B56]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border-2 border-[#0B6E4F] bg-[#0B6E4F]/10 px-4 py-3 text-xs font-semibold text-[#0B6E4F]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border-2 border-[#B91C1C] bg-[#B91C1C]/10 px-4 py-3 text-xs font-semibold text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* SUB-TAB 1: EXAMINATIONS & QUESTION BANK */}
      {subTab === 'exams' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-code text-xs font-bold uppercase text-[#525C6A]">
              Your Authored Papers ({exams.length})
            </p>
            <button
              type="button"
              onClick={openNewExam}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B6E4F] px-4 py-2 text-xs font-bold text-[#FFFDF8] shadow-[2px_2px_0px_#14181F] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Create New Examination
            </button>
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded-2xl bg-[#FFFDF8]" />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {exams.map((ex) => (
                <article
                  key={ex.id}
                  className="flex flex-col justify-between rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-[#14181F] px-2 py-0.5 font-code text-[11px] font-bold text-[#FFFDF8]">
                        {ex.examCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-code text-[10px] font-bold ${
                          ex.isLocked
                            ? 'border-[#C58B1E]/50 bg-[#C58B1E]/15 text-[#92620A]'
                            : 'border-[#0B6E4F]/30 bg-[#0B6E4F]/10 text-[#0B6E4F]'
                        }`}
                      >
                        {ex.isLocked && <Lock className="h-3 w-3" />}
                        {ex.isLocked
                          ? `SNAPSHOT LOCKED (${ex.submissionCount} scripts)`
                          : 'EDITABLE DRAFT'}
                      </span>
                    </div>
                    <h3 className="mt-2 font-editorial text-xl font-bold text-[#14181F]">
                      {ex.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#434B56]">{ex.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2 font-code text-[11px] text-[#525C6A]">
                      <span>{ex.level}</span>
                      <span>• {ex.subject}</span>
                      <span>• {ex.questionCount} Qs</span>
                      <span>• {ex.totalMarks} marks</span>
                      <span>• {ex.durationMinutes} min</span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#14181F]/10 pt-3">
                    {!ex.isLocked && (
                      <button
                        type="button"
                        onClick={() => void openEditExam(ex)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/30 px-3 py-1.5 text-xs font-bold hover:border-[#14181F] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit Questions
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCloneExam(ex.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/30 px-3 py-1.5 text-xs font-bold hover:border-[#14181F] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" /> Clone Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWindowTargetExam(ex);
                        setWinTitle(`${ex.title} Live Sitting`);
                        setWinClassroomId(ex.classroomId ?? classrooms[0]?.id ?? '');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B6E4F]/10 px-3 py-1.5 text-xs font-bold text-[#0B6E4F] hover:bg-[#0B6E4F]/20 cursor-pointer"
                    >
                      <CalendarClock className="h-3.5 w-3.5" /> Schedule Window
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* EXAM BUILDER PANEL */}
          {builderOpen && (
            <form
              onSubmit={(e) => void handleSaveExam(e)}
              className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#14181F]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#14181F]/15 pb-3">
                <h3 className="font-editorial text-2xl font-bold text-[#14181F]">
                  {editingExamId ? 'Edit Examination Draft' : 'New Examination & Question Bank'}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setJsonModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/25 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <FileJson className="h-3.5 w-3.5" /> Bulk Import JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderOpen(false)}
                    className="rounded-lg p-1 hover:bg-[#F7F4EC] cursor-pointer"
                    aria-label="Close builder"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="Paper Title (e.g. Form 3 Mid-Term Calculus)"
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  type="text"
                  value={examCode}
                  onChange={(e) => setExamCode(e.target.value)}
                  placeholder="Paper Code (auto if blank)"
                  disabled={Boolean(editingExamId)}
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 font-code text-sm disabled:opacity-50"
                />
                <select
                  value={examLevel}
                  onChange={(e) =>
                    setExamLevel(e.target.value as 'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA')
                  }
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                >
                  <option value="KCPE">KCPE</option>
                  <option value="KCSE">KCSE</option>
                  <option value="KPSEA">KPSEA</option>
                  <option value="KJSEA">KJSEA</option>
                </select>
                <input
                  type="text"
                  required
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                  placeholder="Subject"
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  min={5}
                  max={300}
                  value={examDuration}
                  onChange={(e) => setExamDuration(Number(e.target.value))}
                  placeholder="Duration (min)"
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <select
                  value={examClassroomId}
                  onChange={(e) => setExamClassroomId(e.target.value)}
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                >
                  <option value="">No assigned classroom</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.level})
                    </option>
                  ))}
                </select>
                <select
                  value={examBookId}
                  onChange={(e) => setExamBookId(e.target.value)}
                  className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                >
                  <option value="">Standalone paper (no book)</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-3 py-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={examIsPublic}
                    onChange={(e) => setExamIsPublic(e.target.checked)}
                  />
                  Open Public Practice Paper
                </label>
              </div>

              <textarea
                rows={2}
                required
                value={examDescription}
                onChange={(e) => setExamDescription(e.target.value)}
                placeholder="Candidate briefing & instructions"
                className="mt-3 w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
              />

              {/* QUESTIONS BUILDER */}
              <div className="mt-5 space-y-4">
                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-xl border-2 border-[#14181F]/20 bg-[#F7F4EC]/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-code text-xs font-bold uppercase text-[#14181F]">
                        Question {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={q.questionType}
                          onChange={(e) => {
                            const nextType = e.target.value as 'mcq' | 'structured';
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx
                                  ? nextType === 'mcq'
                                    ? { ...emptyMcqQuestion(), topic: item.topic, prompt: item.prompt, explanation: item.explanation }
                                    : { ...emptyStructuredQuestion(), topic: item.topic, prompt: item.prompt, explanation: item.explanation }
                                  : item
                              )
                            );
                          }}
                          className="rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-2 py-1 text-xs font-bold"
                        >
                          <option value="mcq">Multiple Choice (MCQ)</option>
                          <option value="structured">Structured / Written</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={q.marks}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx ? { ...item, marks: Number(e.target.value) } : item
                              )
                            )
                          }
                          className="w-16 rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-2 py-1 font-code text-xs"
                          title="Marks"
                        />
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                            }
                            className="rounded-lg p-1 text-[#B91C1C] hover:bg-[#B91C1C]/10 cursor-pointer"
                            aria-label="Remove question"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={q.topic}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, topic: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Topic (e.g. Commercial Arithmetic)"
                        className="rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={q.prompt}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, prompt: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Question Prompt (supports LaTeX e.g. $\frac{3}{4}$)"
                        className="rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-3 py-1.5 text-xs sm:col-span-2"
                      />
                    </div>

                    {q.prompt.trim() && (
                      <div className="mt-2 rounded-lg border border-[#14181F]/10 bg-[#FFFDF8] px-3 py-1.5 text-xs text-[#434B56]">
                        <span className="font-code text-[10px] font-bold uppercase text-[#525C6A]">
                          Live KaTeX Preview:{' '}
                        </span>
                        <MathContent text={q.prompt} />
                      </div>
                    )}

                    {q.questionType === 'mcq' && q.options && (
                      <div className="mt-3 space-y-2">
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                            <label className="flex items-center gap-1.5 text-xs font-bold sm:col-span-2">
                              <input
                                type="radio"
                                name={`correct-${qIdx}`}
                                checked={opt.isCorrect}
                                onChange={() =>
                                  setQuestions((prev) =>
                                    prev.map((item, i) =>
                                      i === qIdx
                                        ? {
                                            ...item,
                                            options: item.options?.map((o, j) => ({
                                              ...o,
                                              isCorrect: j === oIdx,
                                            })),
                                          }
                                        : item
                                    )
                                  )
                                }
                              />
                              Opt {String.fromCharCode(65 + oIdx)}
                            </label>
                            <input
                              type="text"
                              required
                              value={opt.text}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? {
                                          ...item,
                                          options: item.options?.map((o, j) =>
                                            j === oIdx ? { ...o, text: e.target.value } : o
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              placeholder={`Option ${String.fromCharCode(65 + oIdx)} text`}
                              className="rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-2.5 py-1 text-xs sm:col-span-4"
                            />
                            <input
                              type="text"
                              value={opt.rationale ?? ''}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? {
                                          ...item,
                                          options: item.options?.map((o, j) =>
                                            j === oIdx ? { ...o, rationale: e.target.value } : o
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              placeholder={
                                opt.isCorrect
                                  ? 'Correct option (rationale optional)'
                                  : 'Distractor trap explanation for students'
                              }
                              className="rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-2.5 py-1 text-xs sm:col-span-6"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {q.questionType === 'structured' && (
                      <textarea
                        rows={2}
                        required
                        value={q.modelAnswer ?? ''}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, modelAnswer: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Model Marking Scheme Answer"
                        className="mt-2 w-full rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-3 py-1.5 text-xs"
                      />
                    )}

                    <input
                      type="text"
                      required
                      value={q.explanation}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) =>
                            i === qIdx ? { ...item, explanation: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Full worked marking scheme explanation (supports LaTeX)"
                      className="mt-2 w-full rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-3 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setQuestions((p) => [...p, emptyMcqQuestion()])}
                    className="rounded-xl border border-[#14181F]/30 px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    + Add MCQ Question
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuestions((p) => [...p, emptyStructuredQuestion()])}
                    className="rounded-xl border border-[#14181F]/30 px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    + Add Structured Question
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={savingExam}
                  className="rounded-xl bg-[#0B6E4F] px-5 py-2.5 text-sm font-bold text-[#FFFDF8] shadow-[2px_2px_0px_#14181F] cursor-pointer disabled:opacity-50"
                >
                  {savingExam ? 'Saving...' : editingExamId ? 'Save Changes' : 'Publish to Database'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* SUB-TAB 2: STUDY TOPICS LIBRARY */}
      {subTab === 'topics' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {topics.map((tp) => (
              <article
                key={tp.id}
                className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#14181F] px-2 py-0.5 font-code text-[10px] font-bold text-[#FFFDF8]">
                    /{tp.slug}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTopicId(tp.id);
                      setTopicSlug(tp.slug);
                      setTopicTitle(tp.title);
                      setTopicLevel(tp.level);
                      setTopicSubject(tp.subject);
                      setTopicSummary(tp.summary);
                      setTopicKeyPointsText(tp.keyPoints.join('\n'));
                      setTopicTrapsText(tp.examTraps.join('\n'));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/25 px-2.5 py-1 text-xs font-bold cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <h3 className="mt-2 font-editorial text-xl font-bold text-[#14181F]">
                  {tp.title}
                </h3>
                <div className="mt-1 text-xs text-[#434B56]">
                  <MathContent text={tp.summary} />
                </div>
              </article>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleSaveTopic(e)}
            className="space-y-3 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 lg:col-span-5"
          >
            <h3 className="font-editorial text-xl font-bold text-[#14181F]">
              {editingTopicId ? 'Update Study Topic' : 'Add Study Topic Note'}
            </h3>
            <input
              type="text"
              required
              value={topicSlug}
              onChange={(e) => setTopicSlug(e.target.value)}
              placeholder="slug (e.g. quadratic-equations)"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 font-code text-xs"
            />
            <input
              type="text"
              required
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="Topic Title"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={topicLevel}
                onChange={(e) =>
                  setTopicLevel(e.target.value as 'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA')
                }
                className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
              >
                <option value="KCPE">KCPE</option>
                <option value="KCSE">KCSE</option>
                <option value="KPSEA">KPSEA</option>
                <option value="KJSEA">KJSEA</option>
              </select>
              <input
                type="text"
                required
                value={topicSubject}
                onChange={(e) => setTopicSubject(e.target.value)}
                placeholder="Subject"
                className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={3}
              required
              value={topicSummary}
              onChange={(e) => setTopicSummary(e.target.value)}
              placeholder="Core explanation (supports LaTeX $...$)"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              required
              value={topicKeyPointsText}
              onChange={(e) => setTopicKeyPointsText(e.target.value)}
              placeholder="Key Revision Points (1 per line)"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={topicTrapsText}
              onChange={(e) => setTopicTrapsText(e.target.value)}
              placeholder="Common KNEC Exam Traps (1 per line)"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer"
            >
              {editingTopicId ? 'Update Topic in DB' : 'Save Study Topic'}
            </button>
          </form>
        </div>
      )}

      {/* SUB-TAB 3: REVISION BOOKS */}
      {subTab === 'books' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {books.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-4"
              >
                <div>
                  <p className="font-editorial text-lg font-bold text-[#14181F]">{b.title}</p>
                  <p className="font-code text-xs text-[#525C6A]">
                    {b.level} • {b.subject} • {b.examCount} linked exam(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-code text-sm font-bold text-[#0B6E4F]">
                    KES {b.priceKes}
                  </p>
                  <p className="font-code text-[10px] text-[#525C6A]">{b.moderationStatus}</p>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleCreateBook(e)}
            className="space-y-3 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 lg:col-span-5"
          >
            <h3 className="font-editorial text-xl font-bold text-[#14181F]">
              Publish Revision Book
            </h3>
            <input
              type="text"
              required
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="Book Title (e.g. KCSE Biology Paper 1 Drill Pack)"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={bookLevel}
                onChange={(e) =>
                  setBookLevel(e.target.value as 'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA')
                }
                className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
              >
                <option value="KCPE">KCPE</option>
                <option value="KCSE">KCSE</option>
                <option value="KPSEA">KPSEA</option>
                <option value="KJSEA">KJSEA</option>
              </select>
              <input
                type="text"
                required
                value={bookSubject}
                onChange={(e) => setBookSubject(e.target.value)}
                placeholder="Subject"
                className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="number"
              required
              min={0}
              value={bookPriceKes}
              onChange={(e) => setBookPriceKes(Number(e.target.value))}
              placeholder="Price (KES)"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 font-code text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer"
            >
              Publish Book
            </button>
          </form>
        </div>
      )}

      {/* SCHEDULE COLLECTIVE WINDOW MODAL */}
      {windowTargetExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void handleScheduleWindow(e)}
            className="w-full max-w-md space-y-3 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[6px_6px_0px_#14181F]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-bold text-[#14181F]">
                Schedule Collective Window
              </h3>
              <button
                type="button"
                onClick={() => setWindowTargetExam(null)}
                className="rounded-lg p-1 hover:bg-[#F7F4EC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#525C6A]">
              Paper: <strong>{windowTargetExam.title}</strong>
            </p>
            <input
              type="text"
              required
              value={winTitle}
              onChange={(e) => setWinTitle(e.target.value)}
              placeholder="Sitting Title"
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
            />
            <select
              required
              value={winClassroomId}
              onChange={(e) => setWinClassroomId(e.target.value)}
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.level})
                </option>
              ))}
            </select>
            <select
              value={winPolicy}
              onChange={(e) =>
                setWinPolicy(
                  e.target.value as
                    | 'manual_teacher'
                    | 'after_window'
                    | 'immediate_effort_gated'
                    | 'score_only'
                )
              }
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
            >
              <option value="manual_teacher">Manual Teacher Release (Embargoed)</option>
              <option value="after_window">Auto-Unlock After Window Ends</option>
              <option value="immediate_effort_gated">Effort-Gated Immediate</option>
              <option value="score_only">Score Only (No Scheme)</option>
            </select>
            <input
              type="number"
              min={10}
              max={240}
              value={winMinutes}
              onChange={(e) => setWinMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer"
            >
              Create Live Sitting Window
            </button>
          </form>
        </div>
      )}

      {/* BULK JSON IMPORT MODAL */}
      {jsonModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg space-y-3 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[6px_6px_0px_#14181F]">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-bold text-[#14181F]">
                Bulk Import Question JSON Array
              </h3>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="rounded-lg p-1 hover:bg-[#F7F4EC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <textarea
              rows={8}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder='[{"questionType":"mcq","topic":"Algebra","prompt":"Solve $2x=10$","marks":1,"explanation":"$x=5$","options":[{"text":"5","isCorrect":true},{"text":"2","isCorrect":false,"rationale":"Subtracted instead of dividing"}]}]'
              className="w-full rounded-xl border border-[#14181F]/25 p-3 font-code text-xs"
            />
            <button
              type="button"
              onClick={handleImportJson}
              className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer"
            >
              Load Questions into Builder
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
