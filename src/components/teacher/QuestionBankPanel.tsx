import React, { useState, useMemo, useEffect } from 'react';
import { CbtExamPackage } from '../../types/lms';
import {
  CbtQuestionItem,
  cbtSubjectList
} from '../../data/cbtQuestions';
import {
  getStoredQuestionBank,
  saveStoredQuestionBank,
  resetStoredQuestionBank,
  QUESTION_BANK_UPDATED_EVENT
} from '../../utils/questionBankStorage';
import {
  getStoredCbtPackages,
  saveStoredCbtPackages,
  removeQuestionIdFromAllCbtPackages,
  CBT_PACKAGES_UPDATED_EVENT
} from '../../utils/cbtPackageStorage';
import { soundEngine } from '../../utils/audio';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  BookOpen,
  Layers,
  Shuffle,
  Send,
  RotateCcw,
  Check,
  X,
  FolderKanban,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  AlertTriangle
} from 'lucide-react';

interface QuestionBankPanelProps {
  activeTeacherName: string;
  onNavigateToCbt?: () => void;
}

type GroupMode = 'subject' | 'grade' | 'flat';

export const QuestionBankPanel: React.FC<QuestionBankPanelProps> = ({
  activeTeacherName,
  onNavigateToCbt
}) => {
  const [questions, setQuestions] = useState<CbtQuestionItem[]>(() => getStoredQuestionBank());
  const [cbtPackages, setCbtPackages] = useState<CbtExamPackage[]>(() => getStoredCbtPackages());

  useEffect(() => {
    const syncQ = () => setQuestions(getStoredQuestionBank());
    const syncP = () => setCbtPackages(getStoredCbtPackages());
    window.addEventListener(QUESTION_BANK_UPDATED_EVENT, syncQ);
    window.addEventListener(CBT_PACKAGES_UPDATED_EVENT, syncP);
    window.addEventListener('storage', syncQ);
    window.addEventListener('storage', syncP);
    return () => {
      window.removeEventListener(QUESTION_BANK_UPDATED_EVENT, syncQ);
      window.removeEventListener(CBT_PACKAGES_UPDATED_EVENT, syncP);
      window.removeEventListener('storage', syncQ);
      window.removeEventListener('storage', syncP);
    };
  }, []);

  // Filters & Grouping
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [groupMode, setGroupMode] = useState<GroupMode>('subject');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Multi-select for pushing to CBT
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushMode, setPushMode] = useState<'existing' | 'new'>('existing');
  const [targetPackageId, setTargetPackageId] = useState<string>('pkg_fikih');
  const [newPkgTitle, setNewPkgTitle] = useState('');
  const [newPkgSubjectKey, setNewPkgSubjectKey] = useState('fikih');
  const [newPkgGrade, setNewPkgGrade] = useState<number>(0);
  const [newPkgDuration, setNewPkgDuration] = useState<number>(20);
  const [newPkgShuffle, setNewPkgShuffle] = useState<boolean>(true);

  // Add / Edit Question Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSubjectKey, setFormSubjectKey] = useState<string>('fikih');
  const [formGrade, setFormGrade] = useState<number>(2);
  const [formDifficulty, setFormDifficulty] = useState<'Mudah' | 'Sedang' | 'Sulit'>('Sedang');
  const [formQuestion, setFormQuestion] = useState('');
  const [formArabicPrompt, setFormArabicPrompt] = useState('');
  const [formOptions, setFormOptions] = useState<string[]>(['', '', '', '']);
  const [formCorrect, setFormCorrect] = useState<number>(0);
  const [formExplanation, setFormExplanation] = useState('');

  // Inline Delete & Reset Confirm State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Filtered Questions
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchSubj = subjectFilter === 'all' || q.subjectKey === subjectFilter;
      const qGrade = q.grade ?? 0;
      const matchGrade =
        gradeFilter === 'all' ||
        (gradeFilter === '0' && qGrade === 0) ||
        (gradeFilter !== '0' && qGrade === Number(gradeFilter));
      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        q.q.toLowerCase().includes(query) ||
        q.subject.toLowerCase().includes(query) ||
        q.explanation.toLowerCase().includes(query) ||
        q.options.some((opt) => opt.toLowerCase().includes(query));
      return matchSubj && matchGrade && matchSearch;
    });
  }, [questions, subjectFilter, gradeFilter, searchQuery]);

  // Grouped Questions based on groupMode
  const groupedQuestions = useMemo(() => {
    if (groupMode === 'flat') {
      return [
        {
          key: 'all',
          title: 'Semua Soal Terfilter',
          subtitle: `${filteredQuestions.length} butir soal tersedia`,
          badgeClass: 'bg-slate-100 text-slate-800',
          items: filteredQuestions
        }
      ];
    }

    if (groupMode === 'subject') {
      const map = new Map<string, CbtQuestionItem[]>();
      filteredQuestions.forEach((q) => {
        const list = map.get(q.subjectKey) || [];
        list.push(q);
        map.set(q.subjectKey, list);
      });

      const orderKeys = cbtSubjectList.map((s) => s.id);
      const entries = Array.from(map.entries()).sort((a, b) => {
        const idxA = orderKeys.indexOf(a[0]);
        const idxB = orderKeys.indexOf(b[0]);
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      });

      return entries.map(([subjKey, items]) => {
        const subjMeta = cbtSubjectList.find((s) => s.id === subjKey);
        return {
          key: `subj_${subjKey}`,
          title: subjMeta?.name || items[0]?.subject || subjKey,
          subtitle: subjMeta?.category === 'kemenag' ? 'Mata Pelajaran PAI & Kemenag' : 'Mata Pelajaran Umum / Tematik',
          badgeClass: subjMeta?.badgeBg || 'bg-emerald-100 text-emerald-800',
          items
        };
      });
    }

    // Group by Kelas (grade: 1..6 + 0 = Semua Kelas)
    const gradeOrder = [1, 2, 3, 4, 5, 6, 0];
    const map = new Map<number, CbtQuestionItem[]>();
    filteredQuestions.forEach((q) => {
      const g = q.grade ?? 0;
      const list = map.get(g) || [];
      list.push(q);
      map.set(g, list);
    });

    return gradeOrder
      .filter((g) => map.has(g))
      .map((g) => {
        const items = map.get(g) || [];
        return {
          key: `grade_${g}`,
          title: g === 0 ? 'Lintas Kelas (Semua Kelas 1–6)' : `Kelas ${g}`,
          subtitle:
            g === 0
              ? 'Soal umum yang dapat digunakan untuk seluruh jenjang kelas'
              : `Bank soal khusus jenjang Kelas ${g} MI Darul Ulum Sidareja`,
          badgeClass:
            g === 0
              ? 'bg-purple-100 text-purple-900'
              : g <= 3
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-blue-100 text-blue-900',
          items
        };
      });
  }, [filteredQuestions, groupMode]);

  // Subject Counts for Quick Chips
  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    questions.forEach((q) => {
      counts[q.subjectKey] = (counts[q.subjectKey] || 0) + 1;
    });
    return counts;
  }, [questions]);

  // Package inclusion lookup: which CBT packages already use each question?
  const questionPackageUsage = useMemo(() => {
    const usage = new Map<string, string[]>();
    cbtPackages.forEach((pkg) => {
      pkg.questionIds.forEach((qid) => {
        const list = usage.get(qid) || [];
        list.push(pkg.subjectKey === 'all' ? 'Terpadu' : pkg.title.replace('Simulasi CBT ', ''));
        usage.set(qid, list);
      });
    });
    return usage;
  }, [cbtPackages]);

  const toggleGroupCollapse = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Selection Handlers
  const toggleSelectId = (id: string) => {
    soundEngine.playClick();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    soundEngine.playClick();
    const filteredIds = filteredQuestions.map((q) => q.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  // Open Create Question Modal
  const handleOpenCreateModal = () => {
    soundEngine.playClick();
    setEditingId(null);
    setFormSubjectKey(subjectFilter !== 'all' ? subjectFilter : 'fikih');
    setFormGrade(gradeFilter !== 'all' ? Number(gradeFilter) : 2);
    setFormDifficulty('Sedang');
    setFormQuestion('');
    setFormArabicPrompt('');
    setFormOptions(['', '', '', '']);
    setFormCorrect(0);
    setFormExplanation('');
    setEditorOpen(true);
  };

  // Open Edit Question Modal
  const handleOpenEditModal = (q: CbtQuestionItem) => {
    soundEngine.playClick();
    setEditingId(q.id);
    setFormSubjectKey(q.subjectKey);
    setFormGrade(q.grade ?? 0);
    setFormDifficulty(q.difficulty || 'Sedang');
    setFormQuestion(q.q);
    setFormArabicPrompt(q.arabicPrompt || '');
    setFormOptions([
      q.options[0] || '',
      q.options[1] || '',
      q.options[2] || '',
      q.options[3] || ''
    ]);
    setFormCorrect(q.correct);
    setFormExplanation(q.explanation || '');
    setEditorOpen(true);
  };

  // Save Question (Create or Edit)
  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuestion.trim() || formOptions.some((o) => !o.trim())) {
      return;
    }
    soundEngine.playSuccess();
    const subjMeta = cbtSubjectList.find((s) => s.id === formSubjectKey) || cbtSubjectList[0];
    const nowLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    if (editingId) {
      const updated = questions.map((item) => {
        if (item.id === editingId) {
          return {
            ...item,
            subjectKey: subjMeta.id,
            subject: subjMeta.name,
            category: subjMeta.category,
            grade: formGrade,
            difficulty: formDifficulty,
            q: formQuestion.trim(),
            arabicPrompt: formArabicPrompt.trim() || undefined,
            options: formOptions.map((o) => o.trim()),
            correct: formCorrect,
            explanation:
              formExplanation.trim() ||
              `Kunci jawaban benar adalah ${String.fromCharCode(65 + formCorrect)}.`,
            updatedAt: nowLabel
          };
        }
        return item;
      });
      setQuestions(updated);
      saveStoredQuestionBank(updated);
      showToast('Soal berhasil diperbarui dan disimpan ke Bank Soal.');
    } else {
      const newQ: CbtQuestionItem = {
        id: `${subjMeta.id}_${Date.now()}`,
        subjectKey: subjMeta.id,
        subject: subjMeta.name,
        category: subjMeta.category,
        grade: formGrade,
        difficulty: formDifficulty,
        createdBy: activeTeacherName,
        updatedAt: nowLabel,
        q: formQuestion.trim(),
        arabicPrompt: formArabicPrompt.trim() || undefined,
        options: formOptions.map((o) => o.trim()),
        correct: formCorrect,
        explanation:
          formExplanation.trim() ||
          `Kunci jawaban benar adalah ${String.fromCharCode(65 + formCorrect)}.`
      };
      const updated = [newQ, ...questions];
      setQuestions(updated);
      saveStoredQuestionBank(updated);
      showToast(`Soal baru berhasil ditambahkan ke ${subjMeta.name} (${formGrade === 0 ? 'Semua Kelas' : `Kelas ${formGrade}`}).`);
    }

    setEditorOpen(false);
    setEditingId(null);
  };

  // Delete Question
  const handleConfirmDelete = (id: string) => {
    soundEngine.playClick();
    const updated = questions.filter((q) => q.id !== id);
    setQuestions(updated);
    saveStoredQuestionBank(updated);
    removeQuestionIdFromAllCbtPackages(id);
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setConfirmDeleteId(null);
    showToast('Soal berhasil dihapus dari Bank Soal dan paket CBT terkait.');
  };

  // Push Selected Questions to CBT Package
  const handleOpenPushModal = () => {
    if (selectedIds.length === 0) return;
    soundEngine.playClick();
    const firstQ = questions.find((q) => q.id === selectedIds[0]);
    const matchingPkg =
      cbtPackages.find((p) => p.subjectKey === firstQ?.subjectKey) || cbtPackages[0];
    if (matchingPkg) setTargetPackageId(matchingPkg.id);
    if (firstQ) {
      setNewPkgSubjectKey(firstQ.subjectKey);
      setNewPkgGrade(firstQ.grade ?? 0);
      setNewPkgTitle(`Ujian CBT ${firstQ.subject} ${firstQ.grade ? `Kelas ${firstQ.grade}` : ''}`.trim());
    }
    setPushMode('existing');
    setPushModalOpen(true);
  };

  const handleConfirmPushToCbt = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    soundEngine.playReward();

    const nowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    if (pushMode === 'existing') {
      const updatedPkgs = cbtPackages.map((pkg) => {
        if (pkg.id === targetPackageId) {
          const mergedIds = Array.from(new Set([...pkg.questionIds, ...selectedIds]));
          return {
            ...pkg,
            questionIds: mergedIds,
            updatedAt: nowStr
          };
        }
        return pkg;
      });
      setCbtPackages(updatedPkgs);
      saveStoredCbtPackages(updatedPkgs);
      const targetName = cbtPackages.find((p) => p.id === targetPackageId)?.title || 'Paket CBT';
      showToast(`${selectedIds.length} soal berhasil dimasukkan ke "${targetName}".`);
    } else {
      const subjMeta = cbtSubjectList.find((s) => s.id === newPkgSubjectKey) || cbtSubjectList[0];
      const newPkg: CbtExamPackage = {
        id: `pkg_custom_${Date.now()}`,
        title: newPkgTitle.trim() || `Ujian CBT ${subjMeta.name}`,
        subjectKey: subjMeta.id,
        subjectName: subjMeta.name,
        category: subjMeta.category,
        grade: newPkgGrade,
        durationMinutes: Math.max(5, newPkgDuration),
        questionIds: [...selectedIds],
        shuffleQuestions: newPkgShuffle,
        shuffleOptions: false,
        isActive: true,
        teacherName: activeTeacherName,
        description: `Paket ujian CBT dari Bank Soal (${selectedIds.length} butir soal terpilih).`,
        updatedAt: nowStr
      };
      const updatedPkgs = [newPkg, ...cbtPackages];
      setCbtPackages(updatedPkgs);
      saveStoredCbtPackages(updatedPkgs);
      showToast(`Paket CBT baru "${newPkg.title}" berhasil dibuat dengan ${selectedIds.length} soal.`);
    }

    setPushModalOpen(false);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Main Container */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
        {/* Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold">
                <FolderKanban className="w-5 h-5" />
              </span>
              <h3 className="font-bold text-slate-900 text-lg font-serif">
                Bank Soal Terpadu Madrasah (Per Mapel & Per Kelas)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Kelola, kelompokkan berdasarkan mata pelajaran dan kelas, edit, hapus, serta pilih soal untuk dimasukkan langsung ke Simulasi Ujian CBT.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigateToCbt && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToCbt();
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer border border-slate-200"
              >
                <Shuffle className="w-3.5 h-3.5 text-emerald-700" />
                <span>Buka Menu CBT</span>
              </button>
            )}
            <button
              onClick={() => {
                soundEngine.playClick();
                setConfirmResetOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Soal Baru</span>
            </button>
          </div>
        </div>

        {/* Toast Banner */}
        {toastMessage && (
          <div className="bg-emerald-600 text-white px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between shadow-md animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-100 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Quick Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100">
            <div className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider">Total Bank Soal</div>
            <div className="text-2xl font-black font-mono text-indigo-950 mt-0.5">{questions.length} Soal</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Mata Pelajaran</div>
            <div className="text-2xl font-black font-mono text-emerald-950 mt-0.5">{Object.keys(subjectCounts).length} Mapel</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100">
            <div className="text-[11px] font-bold text-blue-800 uppercase tracking-wider">Jenjang Kelas</div>
            <div className="text-2xl font-black font-mono text-blue-950 mt-0.5">Kelas 1–6</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100">
            <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">Dipilih ke CBT</div>
            <div className="text-2xl font-black font-mono text-amber-950 mt-0.5">{selectedIds.length} Soal</div>
          </div>
        </div>

        {/* Subject Quick Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => { soundEngine.playClick(); setSubjectFilter('all'); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition-all ${
              subjectFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Semua Mapel ({questions.length})
          </button>
          {cbtSubjectList.map((s) => (
            <button
              key={s.id}
              onClick={() => { soundEngine.playClick(); setSubjectFilter(s.id); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition-all ${
                subjectFilter === s.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.shortName} ({subjectCounts[s.id] || 0})
            </button>
          ))}
        </div>

        {/* Filter & Grouping Control Bar */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {/* Search Input */}
            <div className="relative min-w-[210px] flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari teks soal / kunci..."
                className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            {/* Filter Kelas */}
            <select
              value={gradeFilter}
              onChange={(e) => { soundEngine.playClick(); setGradeFilter(e.target.value); }}
              className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer focus:outline-hidden"
            >
              <option value="all">Semua Kelas</option>
              <option value="1">Kelas 1</option>
              <option value="2">Kelas 2</option>
              <option value="3">Kelas 3</option>
              <option value="4">Kelas 4</option>
              <option value="5">Kelas 5</option>
              <option value="6">Kelas 6</option>
              <option value="0">Lintas Kelas (1–6)</option>
            </select>

            {/* Grouping Mode Selector */}
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
              <button
                onClick={() => { soundEngine.playClick(); setGroupMode('subject'); }}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1 transition-all ${
                  groupMode === 'subject' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                <span>Per Mapel</span>
              </button>
              <button
                onClick={() => { soundEngine.playClick(); setGroupMode('grade'); }}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1 transition-all ${
                  groupMode === 'grade' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <GraduationCap className="w-3 h-3" />
                <span>Per Kelas</span>
              </button>
              <button
                onClick={() => { soundEngine.playClick(); setGroupMode('flat'); }}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1 transition-all ${
                  groupMode === 'flat' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>Semua</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSelectAllFiltered}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              {filteredQuestions.length > 0 && filteredQuestions.every((q) => selectedIds.includes(q.id))
                ? 'Batal Pilih Semua'
                : `Pilih Semua (${filteredQuestions.length})`}
            </button>

            <button
              disabled={selectedIds.length === 0}
              onClick={handleOpenPushModal}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                selectedIds.length > 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Masukkan ke CBT ({selectedIds.length})</span>
            </button>
          </div>
        </div>

        {/* Sticky Selection Action Bar when items checked */}
        {selectedIds.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-emerald-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong>{selectedIds.length} butir soal</strong> siap dimasukkan ke Simulasi Ujian CBT (urutan soal otomatis diacak per siswa).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedIds([])}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                Kosongkan Pilihan
              </button>
              <button
                onClick={handleOpenPushModal}
                className="px-4 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black cursor-pointer flex items-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Masukkan ke Paket CBT</span>
              </button>
            </div>
          </div>
        )}

        {/* Grouped Question Lists */}
        {groupedQuestions.length === 0 ? (
          <div className="p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-2 text-slate-500">
            <BookOpen className="w-8 h-8 mx-auto text-slate-400" />
            <div className="text-sm font-bold text-slate-700">Tidak ada soal ditemukan</div>
            <div className="text-xs">Ubah filter mata pelajaran/kelas atau tambahkan soal baru ke Bank Soal.</div>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedQuestions.map((group) => {
              const isCollapsed = Boolean(collapsedGroups[group.key]);
              return (
                <div key={group.key} className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                  {/* Group Section Header */}
                  <div
                    onClick={() => toggleGroupCollapse(group.key)}
                    className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 ${group.badgeClass}`}>
                        {group.items.length} Soal
                      </span>
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 text-sm truncate">{group.title}</h4>
                        <p className="text-[11px] text-slate-500 truncate">{group.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundEngine.playClick();
                          const groupIds = group.items.map((x) => x.id);
                          const allGroupSelected = groupIds.every((id) => selectedIds.includes(id));
                          if (allGroupSelected) {
                            setSelectedIds((prev) => prev.filter((id) => !groupIds.includes(id)));
                          } else {
                            setSelectedIds((prev) => Array.from(new Set([...prev, ...groupIds])));
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        {group.items.every((x) => selectedIds.includes(x.id))
                          ? 'Batal Pilih Kelompok'
                          : 'Pilih Kelompok'}
                      </button>
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </div>

                  {/* Group Items */}
                  {!isCollapsed && (
                    <div className="divide-y divide-slate-100">
                      {group.items.map((q, idx) => {
                        const isChecked = selectedIds.includes(q.id);
                        const usedIn = questionPackageUsage.get(q.id) || [];
                        const isDeleting = confirmDeleteId === q.id;

                        return (
                          <div
                            key={q.id}
                            className={`p-4 sm:p-5 transition-colors ${
                              isChecked ? 'bg-emerald-50/40' : 'hover:bg-slate-50/60'
                            }`}
                          >
                            <div className="flex items-start gap-3.5">
                              {/* Selection Checkbox */}
                              <button
                                type="button"
                                onClick={() => toggleSelectId(q.id)}
                                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                                  isChecked
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-white border-slate-300 hover:border-emerald-500'
                                }`}
                                title="Pilih soal untuk dimasukkan ke CBT"
                              >
                                {isChecked && <Check className="w-3.5 h-3.5" />}
                              </button>

                              {/* Question Content */}
                              <div className="flex-1 min-w-0 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono font-bold">
                                      #{idx + 1}
                                    </span>
                                    <span className={`px-2 py-0.5 rounded-md font-bold ${
                                      q.category === 'kemenag'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-indigo-100 text-indigo-800'
                                    }`}>
                                      {q.subject}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-bold">
                                      {q.grade === 0 || q.grade === undefined ? 'Semua Kelas (1–6)' : `Kelas ${q.grade}`}
                                    </span>
                                    {q.difficulty && (
                                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold border border-slate-200">
                                        {q.difficulty}
                                      </span>
                                    )}
                                    {usedIn.length > 0 && (
                                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                        Aktif di {usedIn.length} Paket CBT
                                      </span>
                                    )}
                                  </div>

                                  {/* Edit & Delete Buttons */}
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {!isDeleting ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEditModal(q)}
                                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                        >
                                          <Edit3 className="w-3 h-3" />
                                          <span>Edit</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            soundEngine.playClick();
                                            setConfirmDeleteId(q.id);
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Hapus</span>
                                        </button>
                                      </>
                                    ) : (
                                      <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                                        <span className="text-[11px] font-bold text-rose-800">Hapus soal ini?</span>
                                        <button
                                          type="button"
                                          onClick={() => handleConfirmDelete(q.id)}
                                          className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                        >
                                          Ya, Hapus
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(null)}
                                          className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[10px] font-semibold cursor-pointer"
                                        >
                                          Batal
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {q.arabicPrompt && (
                                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100 text-right font-['Amiri',serif] text-xl text-emerald-950">
                                    {q.arabicPrompt}
                                  </div>
                                )}

                                <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-relaxed">
                                  {q.q}
                                </p>

                                {/* Answer Options Grid */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                                  {q.options.map((opt, oIdx) => {
                                    const isCorrect = oIdx === q.correct;
                                    return (
                                      <div
                                        key={oIdx}
                                        className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
                                          isCorrect
                                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                                            : 'bg-slate-50/70 border-slate-200 text-slate-600'
                                        }`}
                                      >
                                        <span
                                          className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                            isCorrect ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 border border-slate-200'
                                          }`}
                                        >
                                          {String.fromCharCode(65 + oIdx)}
                                        </span>
                                        <span className="truncate">{opt}</span>
                                      </div>
                                    );
                                  })}
                                </div>

                                {q.explanation && (
                                  <div className="text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                                    <strong className="text-slate-800">Pembahasan:</strong> {q.explanation}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= MODAL TAMBAH / EDIT SOAL BANK SOAL ================= */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  Bank Soal MI Darul Ulum Sidareja
                </span>
                <h3 className="text-base font-bold text-slate-900 font-serif">
                  {editingId ? 'Edit Butir Soal' : 'Tambah Soal Baru ke Bank Soal'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mata Pelajaran:</label>
                  <select
                    value={formSubjectKey}
                    onChange={(e) => setFormSubjectKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {cbtSubjectList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kelompok Kelas:</label>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value={0}>Semua Kelas (1–6)</option>
                    <option value={1}>Kelas 1</option>
                    <option value={2}>Kelas 2</option>
                    <option value={3}>Kelas 3</option>
                    <option value={4}>Kelas 4</option>
                    <option value={5}>Kelas 5</option>
                    <option value={6}>Kelas 6</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tingkat Kesulitan:</label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => setFormDifficulty(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Mudah">Mudah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sulit">Sulit</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Teks Arab / Dalil (Opsional):</label>
                <input
                  type="text"
                  value={formArabicPrompt}
                  onChange={(e) => setFormArabicPrompt(e.target.value)}
                  placeholder="Contoh: بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-right font-['Amiri',serif] text-base"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Pertanyaan Soal:</label>
                <textarea
                  rows={3}
                  required
                  value={formQuestion}
                  onChange={(e) => setFormQuestion(e.target.value)}
                  placeholder="Tuliskan pertanyaan pilihan ganda dengan jelas..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-2">
                <label className="font-bold text-slate-700 block">
                  Pilihan Jawaban (Klik huruf untuk menandai Kunci Jawaban yang Benar):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {formOptions.map((opt, idx) => {
                    const isKey = formCorrect === idx;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center gap-2 p-2 rounded-xl border ${
                          isKey ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setFormCorrect(idx);
                          }}
                          title="Jadikan sebagai kunci jawaban benar"
                          className={`w-7 h-7 rounded-lg font-bold text-xs shrink-0 cursor-pointer flex items-center justify-center ${
                            isKey ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </button>
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) => {
                            const next = [...formOptions];
                            next[idx] = e.target.value;
                            setFormOptions(next);
                          }}
                          placeholder={`Isi pilihan ${String.fromCharCode(65 + idx)}`}
                          className="flex-1 bg-transparent text-xs focus:outline-hidden"
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold">
                  Kunci jawaban aktif: Pilihan {String.fromCharCode(65 + formCorrect)}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Pembahasan / Keterangan Jawaban:</label>
                <textarea
                  rows={2}
                  value={formExplanation}
                  onChange={(e) => setFormExplanation(e.target.value)}
                  placeholder="Penjelasan singkat mengapa jawaban tersebut benar (ditampilkan setelah siswa selesai CBT)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  {editingId ? 'Simpan Perubahan Soal' : 'Simpan ke Bank Soal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL MASUKKAN SOAL TERPILIH KE CBT ================= */}
      {pushModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Integrasi Bank Soal → CBT
                </span>
                <h3 className="text-base font-bold text-slate-900 font-serif">
                  Masukkan {selectedIds.length} Soal ke Paket CBT
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPushToCbt} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPushMode('existing')}
                  className={`py-2 rounded-lg font-bold cursor-pointer transition-all ${
                    pushMode === 'existing' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Paket CBT Sudah Ada
                </button>
                <button
                  type="button"
                  onClick={() => setPushMode('new')}
                  className={`py-2 rounded-lg font-bold cursor-pointer transition-all ${
                    pushMode === 'new' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Buat Paket CBT Baru
                </button>
              </div>

              {pushMode === 'existing' ? (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pilih Paket Ujian CBT Tujuan:</label>
                  <select
                    value={targetPackageId}
                    onChange={(e) => setTargetPackageId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    {cbtPackages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.title} ({pkg.grade === 0 ? 'Semua Kelas' : `Kelas ${pkg.grade}`} · Saat ini {pkg.questionIds.length} soal)
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Nama Paket Ujian CBT:</label>
                    <input
                      type="text"
                      required
                      value={newPkgTitle}
                      onChange={(e) => setNewPkgTitle(e.target.value)}
                      placeholder="Contoh: PTS Fikih Kelas 2"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Mapel:</label>
                      <select
                        value={newPkgSubjectKey}
                        onChange={(e) => setNewPkgSubjectKey(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        {cbtSubjectList.map((s) => (
                          <option key={s.id} value={s.id}>{s.shortName}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Target Kelas:</label>
                      <select
                        value={newPkgGrade}
                        onChange={(e) => setNewPkgGrade(Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value={0}>Semua Kls</option>
                        <option value={1}>Kelas 1</option>
                        <option value={2}>Kelas 2</option>
                        <option value={3}>Kelas 3</option>
                        <option value={4}>Kelas 4</option>
                        <option value={5}>Kelas 5</option>
                        <option value={6}>Kelas 6</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Durasi (Mnt):</label>
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={newPkgDuration}
                        onChange={(e) => setNewPkgDuration(Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newPkgShuffle}
                      onChange={(e) => setNewPkgShuffle(e.target.checked)}
                      className="rounded text-emerald-600"
                    />
                    <span className="font-semibold text-emerald-950">
                      Acak urutan soal otomatis agar setiap siswa mendapat nomor berbeda
                    </span>
                  </label>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPushModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Masukkan ke CBT</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= CONFIRM RESET BANK SOAL MODAL ================= */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-amber-100 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h4 className="text-base font-bold font-serif text-slate-900">
                Reset Bank Soal ke Bawaan Madrasah?
              </h4>
              <p className="text-xs text-slate-600">
                Seluruh soal bawaan 10 mata pelajaran untuk Kelas 1–6 akan dipulihkan seperti semula.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSuccess();
                  const restored = resetStoredQuestionBank();
                  setQuestions(restored);
                  setConfirmResetOpen(false);
                  showToast('Bank Soal berhasil dikembalikan ke data bawaan madrasah.');
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer"
              >
                Ya, Reset Default
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
