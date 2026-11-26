import React, { useState, useMemo, useEffect } from 'react';
import { CbtExamPackage } from '../../types/lms';
import {
  CbtQuestionItem,
  cbtSubjectList,
  shuffleQuestionsDeterministically
} from '../../data/cbtQuestions';
import { mockStudents } from '../../data/mockData';
import {
  getStoredQuestionBank,
  QUESTION_BANK_UPDATED_EVENT
} from '../../utils/questionBankStorage';
import {
  getStoredCbtPackages,
  saveStoredCbtPackages,
  resetStoredCbtPackages,
  CBT_PACKAGES_UPDATED_EVENT
} from '../../utils/cbtPackageStorage';
import { soundEngine } from '../../utils/audio';
import {
  Plus,
  Shuffle,
  BookOpen,
  Clock,
  CheckCircle2,
  Edit3,
  Trash2,
  Search,
  Check,
  X,
  Eye,
  Layers,
  Sparkles,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  AlertTriangle
} from 'lucide-react';

interface CbtPackageManagerProps {
  activeTeacherName: string;
  externalOpenPickerSignal?: number;
  externalOpenNewPackageSignal?: number;
}

export const CbtPackageManager: React.FC<CbtPackageManagerProps> = ({
  activeTeacherName,
  externalOpenPickerSignal = 0,
  externalOpenNewPackageSignal = 0
}) => {
  const [packages, setPackages] = useState<CbtExamPackage[]>(() => getStoredCbtPackages());
  const [questionBank, setQuestionBank] = useState<CbtQuestionItem[]>(() => getStoredQuestionBank());

  useEffect(() => {
    const syncPkgs = () => setPackages(getStoredCbtPackages());
    const syncBank = () => setQuestionBank(getStoredQuestionBank());
    window.addEventListener(CBT_PACKAGES_UPDATED_EVENT, syncPkgs);
    window.addEventListener(QUESTION_BANK_UPDATED_EVENT, syncBank);
    window.addEventListener('storage', syncPkgs);
    window.addEventListener('storage', syncBank);
    return () => {
      window.removeEventListener(CBT_PACKAGES_UPDATED_EVENT, syncPkgs);
      window.removeEventListener(QUESTION_BANK_UPDATED_EVENT, syncBank);
      window.removeEventListener('storage', syncPkgs);
      window.removeEventListener('storage', syncBank);
    };
  }, []);

  // Filter packages list
  const [pkgSubjectFilter, setPkgSubjectFilter] = useState<string>('all');
  const [pkgGradeFilter, setPkgGradeFilter] = useState<string>('all');
  const [expandedPkgId, setExpandedPkgId] = useState<string | null>(null);
  const [confirmDeletePkgId, setConfirmDeletePkgId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Create / Edit CBT Package Modal
  const [pkgEditorOpen, setPkgEditorOpen] = useState<boolean>(false);
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgSubjectKey, setPkgSubjectKey] = useState('fikih');
  const [pkgGrade, setPkgGrade] = useState<number>(0);
  const [pkgDuration, setPkgDuration] = useState<number>(15);
  const [pkgShuffleQ, setPkgShuffleQ] = useState<boolean>(true);
  const [pkgShuffleOpt, setPkgShuffleOpt] = useState<boolean>(false);
  const [pkgActive, setPkgActive] = useState<boolean>(true);
  const [pkgDesc, setPkgDesc] = useState('');

  // Bank Soal Picker Modal ("Ambil Soal dari Bank Soal")
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [pickerTargetPkgId, setPickerTargetPkgId] = useState<string>('');
  const [pickerSelectedIds, setPickerSelectedIds] = useState<string[]>([]);
  const [pickerSubjectFilter, setPickerSubjectFilter] = useState<string>('all');
  const [pickerGradeFilter, setPickerGradeFilter] = useState<string>('all');
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [randomCountInput, setRandomCountInput] = useState<number>(5);

  // Shuffle Preview Modal (compare 2 students)
  const [previewPkg, setPreviewPkg] = useState<CbtExamPackage | null>(null);
  const [previewStudentAId, setPreviewStudentAId] = useState<string>(mockStudents[0]?.id || 'std_01');
  const [previewStudentBId, setPreviewStudentBId] = useState<string>(mockStudents[2]?.id || mockStudents[1]?.id || 'std_02');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // External triggers from Menu CBT header
  useEffect(() => {
    if (externalOpenPickerSignal > 0 && packages.length > 0) {
      handleOpenBankPicker(packages[0]);
    }
  }, [externalOpenPickerSignal]);

  useEffect(() => {
    if (externalOpenNewPackageSignal > 0) {
      handleOpenCreatePkg();
    }
  }, [externalOpenNewPackageSignal]);

  const bankById = useMemo(() => {
    const map = new Map<string, CbtQuestionItem>();
    questionBank.forEach((q) => map.set(q.id, q));
    return map;
  }, [questionBank]);

  const filteredPackages = useMemo(() => {
    return packages.filter((pkg) => {
      const matchSubj = pkgSubjectFilter === 'all' || pkg.subjectKey === pkgSubjectFilter;
      const matchGrade =
        pkgGradeFilter === 'all' ||
        (pkgGradeFilter === '0' && pkg.grade === 0) ||
        (pkgGradeFilter !== '0' && pkg.grade === Number(pkgGradeFilter));
      return matchSubj && matchGrade;
    });
  }, [packages, pkgSubjectFilter, pkgGradeFilter]);

  // Open Create Package Modal
  const handleOpenCreatePkg = () => {
    soundEngine.playClick();
    setEditingPkgId(null);
    setPkgTitle('');
    setPkgSubjectKey('fikih');
    setPkgGrade(2);
    setPkgDuration(20);
    setPkgShuffleQ(true);
    setPkgShuffleOpt(false);
    setPkgActive(true);
    setPkgDesc('');
    setPkgEditorOpen(true);
  };

  // Open Edit Package Modal
  const handleOpenEditPkg = (pkg: CbtExamPackage) => {
    soundEngine.playClick();
    setEditingPkgId(pkg.id);
    setPkgTitle(pkg.title);
    setPkgSubjectKey(pkg.subjectKey);
    setPkgGrade(pkg.grade);
    setPkgDuration(pkg.durationMinutes);
    setPkgShuffleQ(pkg.shuffleQuestions);
    setPkgShuffleOpt(Boolean(pkg.shuffleOptions));
    setPkgActive(pkg.isActive);
    setPkgDesc(pkg.description);
    setPkgEditorOpen(true);
  };

  const handleSavePkg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgTitle.trim()) return;
    soundEngine.playSuccess();
    const subjMeta = cbtSubjectList.find((s) => s.id === pkgSubjectKey);
    const nowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    if (editingPkgId) {
      const updated = packages.map((p) => {
        if (p.id === editingPkgId) {
          return {
            ...p,
            title: pkgTitle.trim(),
            subjectKey: pkgSubjectKey,
            subjectName: pkgSubjectKey === 'all' ? 'Paket Terpadu (Semua Mapel)' : (subjMeta?.name || p.subjectName),
            category: subjMeta?.category || p.category,
            grade: pkgGrade,
            durationMinutes: Math.max(5, pkgDuration),
            shuffleQuestions: pkgShuffleQ,
            shuffleOptions: pkgShuffleOpt,
            isActive: pkgActive,
            description: pkgDesc.trim() || p.description,
            updatedAt: nowStr
          };
        }
        return p;
      });
      setPackages(updated);
      saveStoredCbtPackages(updated);
      showToast(`Pengaturan paket "${pkgTitle.trim()}" berhasil disimpan.`);
      setPkgEditorOpen(false);
    } else {
      const newPkg: CbtExamPackage = {
        id: `pkg_custom_${Date.now()}`,
        title: pkgTitle.trim(),
        subjectKey: pkgSubjectKey,
        subjectName: pkgSubjectKey === 'all' ? 'Paket Terpadu (Semua Mapel)' : (subjMeta?.name || 'Umum'),
        category: subjMeta?.category || 'kemenag',
        grade: pkgGrade,
        durationMinutes: Math.max(5, pkgDuration),
        questionIds: [],
        shuffleQuestions: pkgShuffleQ,
        shuffleOptions: pkgShuffleOpt,
        isActive: pkgActive,
        teacherName: activeTeacherName,
        description: pkgDesc.trim() || `Ujian CBT ${subjMeta?.name || ''} oleh ${activeTeacherName}.`,
        updatedAt: nowStr
      };
      const updated = [newPkg, ...packages];
      setPackages(updated);
      saveStoredCbtPackages(updated);
      setPkgEditorOpen(false);
      // Automatically open "Ambil Soal dari Bank Soal" for this newly created CBT package!
      handleOpenBankPicker(newPkg);
    }
  };

  // Toggle quick booleans on a package card
  const togglePkgShuffle = (pkgId: string) => {
    soundEngine.playClick();
    const updated = packages.map((p) =>
      p.id === pkgId ? { ...p, shuffleQuestions: !p.shuffleQuestions } : p
    );
    setPackages(updated);
    saveStoredCbtPackages(updated);
  };

  const togglePkgActive = (pkgId: string) => {
    soundEngine.playClick();
    const updated = packages.map((p) =>
      p.id === pkgId ? { ...p, isActive: !p.isActive } : p
    );
    setPackages(updated);
    saveStoredCbtPackages(updated);
  };

  const handleRemoveSingleQuestionFromPkg = (pkgId: string, questionId: string) => {
    soundEngine.playClick();
    const updated = packages.map((p) =>
      p.id === pkgId
        ? { ...p, questionIds: p.questionIds.filter((id) => id !== questionId) }
        : p
    );
    setPackages(updated);
    saveStoredCbtPackages(updated);
  };

  const handleDeletePkg = (pkgId: string) => {
    soundEngine.playClick();
    const updated = packages.filter((p) => p.id !== pkgId);
    setPackages(updated);
    saveStoredCbtPackages(updated);
    setConfirmDeletePkgId(null);
    showToast('Paket ujian CBT berhasil dihapus.');
  };

  // ================= BANK SOAL PICKER MODAL ("Ambil Soal dari Bank Soal") =================
  const handleOpenBankPicker = (pkg: CbtExamPackage) => {
    soundEngine.playClick();
    setPickerTargetPkgId(pkg.id);
    setPickerSelectedIds([...pkg.questionIds]);
    setPickerSubjectFilter(pkg.subjectKey === 'all' ? 'all' : pkg.subjectKey);
    setPickerGradeFilter(pkg.grade === 0 ? 'all' : String(pkg.grade));
    setPickerSearch('');
    setPickerOpen(true);
  };

  const handleChangePickerTargetPkg = (newPkgId: string) => {
    setPickerTargetPkgId(newPkgId);
    const pkg = packages.find((p) => p.id === newPkgId);
    if (pkg) {
      setPickerSelectedIds([...pkg.questionIds]);
      setPickerSubjectFilter(pkg.subjectKey === 'all' ? 'all' : pkg.subjectKey);
      setPickerGradeFilter(pkg.grade === 0 ? 'all' : String(pkg.grade));
    }
  };

  const pickerFilteredQuestions = useMemo(() => {
    return questionBank.filter((q) => {
      const matchSubj = pickerSubjectFilter === 'all' || q.subjectKey === pickerSubjectFilter;
      const qGrade = q.grade ?? 0;
      const matchGrade =
        pickerGradeFilter === 'all' ||
        (pickerGradeFilter === '0' && qGrade === 0) ||
        (pickerGradeFilter !== '0' && qGrade === Number(pickerGradeFilter));
      const query = pickerSearch.trim().toLowerCase();
      const matchSearch =
        !query ||
        q.q.toLowerCase().includes(query) ||
        q.subject.toLowerCase().includes(query);
      return matchSubj && matchGrade && matchSearch;
    });
  }, [questionBank, pickerSubjectFilter, pickerGradeFilter, pickerSearch]);

  const togglePickerQuestion = (id: string) => {
    soundEngine.playClick();
    setPickerSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePickerSelectAllFiltered = () => {
    soundEngine.playClick();
    const ids = pickerFilteredQuestions.map((q) => q.id);
    const allChecked = ids.length > 0 && ids.every((id) => pickerSelectedIds.includes(id));
    if (allChecked) {
      setPickerSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setPickerSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handlePickerAddRandom = () => {
    soundEngine.playReward();
    const unselectedPool = pickerFilteredQuestions.filter((q) => !pickerSelectedIds.includes(q.id));
    const pool = unselectedPool.length > 0 ? unselectedPool : pickerFilteredQuestions;
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    const picked = copy.slice(0, Math.max(1, randomCountInput)).map((q) => q.id);
    setPickerSelectedIds((prev) => Array.from(new Set([...prev, ...picked])));
  };

  const handleSavePickerToCbt = () => {
    if (!pickerTargetPkgId) return;
    soundEngine.playReward();
    const validIds = pickerSelectedIds.filter((id) => bankById.has(id));
    const nowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const updated = packages.map((p) =>
      p.id === pickerTargetPkgId
        ? { ...p, questionIds: validIds, updatedAt: nowStr }
        : p
    );
    setPackages(updated);
    saveStoredCbtPackages(updated);
    const targetName = packages.find((p) => p.id === pickerTargetPkgId)?.title || 'Paket CBT';
    setPickerOpen(false);
    showToast(`Berhasil memasukkan ${validIds.length} soal dari Bank Soal ke "${targetName}".`);
  };

  // Shuffle Comparison Preview Data
  const shuffleComparison = useMemo(() => {
    if (!previewPkg) return null;
    const pool = previewPkg.questionIds
      .map((id) => bankById.get(id))
      .filter((item): item is CbtQuestionItem => Boolean(item));
    const studentA = mockStudents.find((s) => s.id === previewStudentAId) || mockStudents[0];
    const studentB = mockStudents.find((s) => s.id === previewStudentBId) || mockStudents[1];
    const listA = shuffleQuestionsDeterministically(
      pool,
      studentA.nis || studentA.id,
      `${previewPkg.id}_0`,
      previewPkg.shuffleQuestions,
      Boolean(previewPkg.shuffleOptions)
    );
    const listB = shuffleQuestionsDeterministically(
      pool,
      studentB.nis || studentB.id,
      `${previewPkg.id}_0`,
      previewPkg.shuffleQuestions,
      Boolean(previewPkg.shuffleOptions)
    );
    return { studentA, studentB, listA, listB };
  }, [previewPkg, previewStudentAId, previewStudentBId, bankById]);

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Control Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-white border border-emerald-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
              Terintegrasi Bank Soal
            </span>
            <span className="text-xs font-semibold text-emerald-800">
              {packages.filter((p) => p.isActive).length} Paket CBT Aktif • Acak Soal Per Siswa
            </span>
          </div>
          <h4 className="text-sm sm:text-base font-bold text-slate-900 font-serif">
            Kelola Paket Ujian CBT & Ambil Soal Langsung dari Bank Soal
          </h4>
          <p className="text-xs text-slate-600 max-w-2xl">
            Guru tidak perlu mengetik ulang soal satu per satu. Klik <strong>Ambil Soal dari Bank Soal</strong> pada paket ujian mana saja, pilih soal berdasarkan mapel/kelas, dan aktifkan pengacakan soal agar urutan nomor berbeda bagi tiap siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const target = filteredPackages[0] || packages[0];
              if (target) handleOpenBankPicker(target);
            }}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Ambil Soal dari Bank Soal</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreatePkg}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Paket CBT Baru</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-100 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button onClick={() => setToastMsg(null)} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Package Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={pkgSubjectFilter}
            onChange={(e) => { soundEngine.playClick(); setPkgSubjectFilter(e.target.value); }}
            className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="all">Semua Mata Pelajaran</option>
            {cbtSubjectList.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <select
            value={pkgGradeFilter}
            onChange={(e) => { soundEngine.playClick(); setPkgGradeFilter(e.target.value); }}
            className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="all">Semua Target Kelas</option>
            <option value="0">Semua Kelas (1–6)</option>
            <option value="1">Kelas 1</option>
            <option value="2">Kelas 2</option>
            <option value="3">Kelas 3</option>
            <option value="4">Kelas 4</option>
            <option value="5">Kelas 5</option>
            <option value="6">Kelas 6</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Paket Default</span>
        </button>
      </div>

      {/* CBT Package Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPackages.map((pkg) => {
          const resolvedQuestions = pkg.questionIds
            .map((id) => bankById.get(id))
            .filter((item): item is CbtQuestionItem => Boolean(item));
          const isExpanded = expandedPkgId === pkg.id;
          const isDeleting = confirmDeletePkgId === pkg.id;

          return (
            <div
              key={pkg.id}
              className={`rounded-2xl border p-5 transition-all flex flex-col justify-between space-y-4 ${
                pkg.isActive ? 'bg-white border-slate-200 shadow-2xs' : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="space-y-3">
                {/* Top Meta Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className={`px-2 py-0.5 rounded-md font-bold ${
                      pkg.category === 'kemenag' ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'
                    }`}>
                      {pkg.subjectName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-bold">
                      {pkg.grade === 0 ? 'Semua Kelas (1–6)' : `Kelas ${pkg.grade}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono font-bold flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-600" />
                      {pkg.durationMinutes} Menit
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => togglePkgActive(pkg.id)}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer border transition-colors shrink-0 ${
                      pkg.isActive
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-slate-200 text-slate-600 border-slate-300'
                    }`}
                  >
                    {pkg.isActive ? '● Aktif di Siswa' : '○ Nonaktif'}
                  </button>
                </div>

                {/* Title & Desc */}
                <div>
                  <h4 className="font-bold text-slate-900 text-sm sm:text-base">{pkg.title}</h4>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{pkg.description}</p>
                </div>

                {/* Stats & Randomization Controls */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-900">
                      {resolvedQuestions.length} Soal Terpilih
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedPkgId(isExpanded ? null : pkg.id)}
                      className="text-indigo-700 hover:underline font-semibold text-[11px] flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Tutup Daftar' : 'Lihat Soal'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => togglePkgShuffle(pkg.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer border transition-colors ${
                      pkg.shuffleQuestions
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : 'bg-white text-slate-500 border-slate-200'
                    }`}
                    title="Aktifkan/matikan pengacakan urutan soal per siswa"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>Acak Soal: {pkg.shuffleQuestions ? 'AKTIF' : 'MATI'}</span>
                  </button>
                </div>

                {/* Expandable Selected Questions List */}
                {isExpanded && (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5 max-h-52 overflow-y-auto text-xs">
                    {resolvedQuestions.length === 0 ? (
                      <div className="text-slate-400 text-center py-3">
                        Belum ada soal dipilih. Klik &quot;Ambil Soal dari Bank Soal&quot;.
                      </div>
                    ) : (
                      resolvedQuestions.map((q, i) => (
                        <div
                          key={q.id}
                          className="flex items-start justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-slate-500 mr-1.5">#{i + 1}</span>
                            <span className="text-slate-800 font-medium">{q.q}</span>
                            <span className="ml-1.5 text-[10px] text-blue-700 font-semibold">
                              ({q.subject} · {q.grade === 0 ? 'Semua Kls' : `Kls ${q.grade}`})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSingleQuestionFromPkg(pkg.id, q.id)}
                            title="Keluarkan soal ini dari paket CBT"
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Card Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenBankPicker(pkg)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Ambil Soal dari Bank Soal</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={resolvedQuestions.length === 0}
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewPkg(pkg);
                    }}
                    className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 disabled:opacity-40 text-indigo-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    title="Lihat simulasi urutan acak soal antar siswa"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Cek Acak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEditPkg(pkg)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    title="Edit Pengaturan Paket"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {!isDeleting ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePkgId(pkg.id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                      title="Hapus Paket CBT"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-xl text-[10px]">
                      <button
                        type="button"
                        onClick={() => handleDeletePkg(pkg.id)}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold cursor-pointer"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePkgId(null)}
                        className="px-1.5 py-0.5 rounded bg-white text-slate-600 font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ================= MODAL AMBIL SOAL DARI BANK SOAL ================= */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[10px] uppercase tracking-wider inline-flex items-center gap-1 mb-1">
                  <FolderOpen className="w-3 h-3" />
                  <span>Ambil Soal dari Bank Soal</span>
                </span>
                <h3 className="text-base sm:text-lg font-bold font-serif">
                  Pilih Soal untuk Dimasukkan ke Ujian CBT
                </h3>
                <p className="text-xs text-slate-300">
                  Centang soal dari Bank Soal berdasarkan Mata Pelajaran atau Kelas tanpa perlu menginput satu per satu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Target Package & Filters Bar */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="font-bold text-slate-700 block mb-1">Paket CBT Tujuan:</label>
                  <select
                    value={pickerTargetPkgId}
                    onChange={(e) => handleChangePickerTargetPkg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                  >
                    {packages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.title} ({pkg.grade === 0 ? 'Semua Kelas' : `Kelas ${pkg.grade}`})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quick Random Pick Helper */}
                <div className="flex items-end gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Ambil Acak Cepat:</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={randomCountInput}
                        onChange={(e) => setRandomCountInput(Number(e.target.value))}
                        className="w-16 px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-mono text-center font-bold"
                      />
                      <button
                        type="button"
                        onClick={handlePickerAddRandom}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Pilih Soal Acak</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Filter Bank Soal */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Cari pertanyaan di Bank Soal..."
                    className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-200"
                  />
                </div>

                <select
                  value={pickerSubjectFilter}
                  onChange={(e) => setPickerSubjectFilter(e.target.value)}
                  className="px-3 py-2 bg-white rounded-xl border border-slate-200 font-semibold"
                >
                  <option value="all">Semua Mapel</option>
                  {cbtSubjectList.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                <select
                  value={pickerGradeFilter}
                  onChange={(e) => setPickerGradeFilter(e.target.value)}
                  className="px-3 py-2 bg-white rounded-xl border border-slate-200 font-semibold"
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

                <button
                  type="button"
                  onClick={handlePickerSelectAllFiltered}
                  className="px-3 py-2 bg-white hover:bg-slate-100 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  {pickerFilteredQuestions.length > 0 &&
                  pickerFilteredQuestions.every((q) => pickerSelectedIds.includes(q.id))
                    ? 'Batal Pilih Filter'
                    : `Pilih Semua (${pickerFilteredQuestions.length})`}
                </button>
              </div>
            </div>

            {/* Question List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {pickerFilteredQuestions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Tidak ada soal di Bank Soal yang sesuai dengan filter mata pelajaran / kelas ini.
                </div>
              ) : (
                pickerFilteredQuestions.map((q) => {
                  const checked = pickerSelectedIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      onClick={() => togglePickerQuestion(q.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                        checked
                          ? 'bg-emerald-50/70 border-emerald-400 shadow-2xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            {q.subject}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-bold">
                            {q.grade === 0 || q.grade === undefined ? 'Semua Kelas' : `Kelas ${q.grade}`}
                          </span>
                          {q.difficulty && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                              {q.difficulty}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 leading-snug">{q.q}</p>
                        <div className="text-[11px] text-emerald-800">
                          Kunci: <strong>{String.fromCharCode(65 + q.correct)}. {q.options[q.correct]}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-bold text-slate-800">
                  Terpilih: <strong className="text-emerald-700 font-mono text-sm">{pickerSelectedIds.length}</strong> Soal
                </span>
                {pickerSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerSelectedIds([])}
                    className="text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSavePickerToCbt}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Simpan ke Paket CBT ({pickerSelectedIds.length} Soal)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL BUAT / EDIT PAKET CBT ================= */}
      {pkgEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Konfigurasi Paket Ujian CBT
                </span>
                <h3 className="text-base font-bold text-slate-900 font-serif">
                  {editingPkgId ? 'Edit Pengaturan Paket CBT' : 'Buat Paket Ujian CBT Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPkgEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePkg} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nama Paket Ujian CBT:</label>
                <input
                  type="text"
                  required
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="Contoh: Penilaian Harian Fikih Bab Wudhu Kelas 2"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mata Pelajaran:</label>
                  <select
                    value={pkgSubjectKey}
                    onChange={(e) => setPkgSubjectKey(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {cbtSubjectList.map((s) => (
                      <option key={s.id} value={s.id}>{s.shortName}</option>
                    ))}
                    <option value="all">Semua Mapel</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Kelas:</label>
                  <select
                    value={pkgGrade}
                    onChange={(e) => setPkgGrade(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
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
                  <label className="font-bold text-slate-700 block mb-1">Durasi (Menit):</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={pkgDuration}
                    onChange={(e) => setPkgDuration(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkgShuffleQ}
                    onChange={(e) => setPkgShuffleQ(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span className="font-semibold text-emerald-950">
                    Acak urutan nomor soal per siswa (anti-contek)
                  </span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkgShuffleOpt}
                    onChange={(e) => setPkgShuffleOpt(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span className="font-semibold text-slate-800">
                    Acak juga urutan pilihan jawaban (A, B, C, D)
                  </span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkgActive}
                    onChange={(e) => setPkgActive(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span className="font-semibold text-slate-800">
                    Tampilkan paket ujian ini di dasbor CBT siswa
                  </span>
                </label>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Deskripsi Ujian:</label>
                <textarea
                  rows={2}
                  value={pkgDesc}
                  onChange={(e) => setPkgDesc(e.target.value)}
                  placeholder="Materi cakupan atau catatan pengerjaan untuk siswa..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPkgEditorOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer"
                >
                  {editingPkgId ? 'Simpan Pengaturan' : 'Buat & Pilih Soal dari Bank Soal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL PRATINJAU ACAK URUTAN SOAL ANTAR SISWA ================= */}
      {previewPkg && shuffleComparison && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Verifikasi Pengacakan Anti-Contek
                </span>
                <h3 className="text-base font-bold font-serif">
                  Simulasi Urutan Soal Berbeda Antar Siswa: {previewPkg.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPkg(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs shrink-0">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Santri Pembanding 1:</label>
                <select
                  value={previewStudentAId}
                  onChange={(e) => setPreviewStudentAId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {mockStudents.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.gradeLabel})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Santri Pembanding 2:</label>
                <select
                  value={previewStudentBId}
                  onChange={(e) => setPreviewStudentBId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {mockStudents.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.gradeLabel})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Student A Order */}
              <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2.5">
                <div className="font-bold text-emerald-950 pb-2 border-b border-emerald-200 flex items-center justify-between">
                  <span>Urutan {shuffleComparison.studentA.name}</span>
                  <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-emerald-200">
                    {shuffleComparison.listA.length} Soal
                  </span>
                </div>
                {shuffleComparison.listA.map((q, idx) => (
                  <div key={q.id} className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="font-mono font-black text-emerald-700 mr-1.5">No. {idx + 1}</span>
                    <span className="text-slate-800">{q.q}</span>
                  </div>
                ))}
              </div>

              {/* Student B Order */}
              <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-2.5">
                <div className="font-bold text-blue-950 pb-2 border-b border-blue-200 flex items-center justify-between">
                  <span>Urutan {shuffleComparison.studentB.name}</span>
                  <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-blue-200">
                    {shuffleComparison.listB.length} Soal
                  </span>
                </div>
                {shuffleComparison.listB.map((q, idx) => (
                  <div key={q.id} className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="font-mono font-black text-blue-700 mr-1.5">No. {idx + 1}</span>
                    <span className="text-slate-800">{q.q}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRM RESET PAKET CBT ================= */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-amber-100 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h4 className="text-base font-bold font-serif text-slate-900">
                Reset Paket CBT ke Bawaan?
              </h4>
              <p className="text-xs text-slate-600">
                Seluruh paket CBT per mata pelajaran akan dikembalikan ke daftar soal bawaan.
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
                  const restored = resetStoredCbtPackages();
                  setPackages(restored);
                  setConfirmResetOpen(false);
                  showToast('Paket CBT berhasil dikembalikan ke pengaturan default.');
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer"
              >
                Ya, Reset Paket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
