import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Student, Assignment, LearningMaterial, DayLessonSchedule, LessonSession } from '../../types/lms';
import { mockDailyLessonSchedules } from '../../data/mockData';
import { getStoredMaterials, MATERIALS_UPDATED_EVENT } from '../../utils/materialsStorage';
import { getStoredAssignments, saveStoredAssignments, ASSIGNMENTS_UPDATED_EVENT } from '../../utils/assignmentsStorage';
import { checkMaterialScheduleAccess } from '../../utils/materialAccess';
import { MaterialReaderModal } from '../common/MaterialReaderModal';
import { GamifiedQuizModal } from '../lowgrade/GamifiedQuizModal';
import { CbtExamModal } from '../cbt/CbtExamModal';
import { soundEngine, speakInstruction } from '../../utils/audio';
import confetti from 'canvas-confetti';
import {
  FileText,
  UploadCloud,
  Mic,
  Clock,
  CheckCircle2,
  Send,
  X,
  BookOpen,
  Calendar,
  Sparkles,
  ChevronRight,
  FileCheck,
  FolderOpen,
  Download,
  Film,
  Music,
  MapPin,
  CalendarDays,
  Star,
  Flame,
  Trophy,
  HeartHandshake,
  Volume2,
  Lock,
  Unlock,
  ShieldAlert
} from 'lucide-react';

interface StudentDashboardProps {
  student: Student;
  onNavigateTab: (tab: string) => void;
  onUpdateStats: (stars: number, points: number) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  student,
  onNavigateTab,
  onUpdateStats
}) => {
  const [activeView, setActiveView] = useState<'modul_guru' | 'tugas' | 'jadwal'>('modul_guru');

  // Assignments synced with TeacherDashboard via localStorage
  const [allAssignments, setAllAssignments] = useState<Assignment[]>(() => getStoredAssignments());
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);

  // Materials synced with TeacherDashboard via localStorage
  const [materials, setMaterials] = useState<LearningMaterial[]>(() => getStoredMaterials());
  const [selectedModule, setSelectedModule] = useState<LearningMaterial | null>(null);
  const [moduleFilterCategory, setModuleFilterCategory] = useState<'semua' | 'kemenag' | 'umum'>('semua');
  const [moduleScheduleFilter, setModuleScheduleFilter] = useState<'semua' | 'terbuka' | 'terkunci'>('semua');

  // Live clock for schedule-based material access control
  const [nowTime, setNowTime] = useState<Date>(() => new Date());
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTime(new Date());
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // Sync materials & assignments across tabs and custom events
  useEffect(() => {
    const syncMaterials = () => setMaterials(getStoredMaterials());
    const syncAssignments = () => setAllAssignments(getStoredAssignments());

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'madrasahku_learning_materials') syncMaterials();
      if (e.key === 'madrasahku_assignments') syncAssignments();
    };

    syncMaterials();
    syncAssignments();
    window.addEventListener('storage', handleStorage);
    window.addEventListener(MATERIALS_UPDATED_EVENT, syncMaterials);
    window.addEventListener(ASSIGNMENTS_UPDATED_EVENT, syncAssignments);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(MATERIALS_UPDATED_EVENT, syncMaterials);
      window.removeEventListener(ASSIGNMENTS_UPDATED_EVENT, syncAssignments);
    };
  }, [activeView]);

  // Day schedule state
  const getTodayDayName = (): string => {
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const current = dayNames[nowTime.getDay()];
    return current === 'Minggu' ? 'Senin' : current;
  };

  const [selectedScheduleDay, setSelectedScheduleDay] = useState<string>(getTodayDayName());
  const [scheduleViewMode, setScheduleViewMode] = useState<'harian' | 'pekanan'>('harian');

  const classSchedules: DayLessonSchedule[] =
    mockDailyLessonSchedules[student.grade] ||
    (student.grade <= 3 ? mockDailyLessonSchedules[2] : mockDailyLessonSchedules[5]) ||
    [];

  const activeDaySchedule =
    classSchedules.find(s => (s.day || s.dayName || '').toLowerCase() === selectedScheduleDay.toLowerCase()) ||
    classSchedules[0];

  // Submission Form State
  const [submissionType, setSubmissionType] = useState<'teks' | 'audio' | 'dokumen'>('dokumen');
  const [textSubmission, setTextSubmission] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileSize, setUploadedFileSize] = useState<string | null>(null);
  const [audioRecorded, setAudioRecorded] = useState(false);

  // Modals
  const [cbtModalOpen, setCbtModalOpen] = useState(false);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter assignments for student's class (or grade === 0 for all classes)
  const studentAssignments = useMemo(
    () => allAssignments.filter(a => a.grade === student.grade || a.grade === 0),
    [allAssignments, student.grade]
  );

  // Filter materials strictly for student's class (or grade === 0 for all classes)
  const classMaterials = useMemo(
    () => materials.filter(m => m.grade === student.grade || m.grade === 0),
    [materials, student.grade]
  );

  const materialsWithAccess = useMemo(
    () =>
      classMaterials.map((mat) => ({
        material: mat,
        access: checkMaterialScheduleAccess(mat, nowTime)
      })),
    [classMaterials, nowTime]
  );

  const openMaterialsCount = materialsWithAccess.filter(item => item.access.isAccessible).length;
  const lockedMaterialsCount = materialsWithAccess.length - openMaterialsCount;

  const filteredMaterials = materialsWithAccess.filter(({ material, access }) => {
    const matchCategory = moduleFilterCategory === 'semua' || material.category === moduleFilterCategory;
    const matchSchedule =
      moduleScheduleFilter === 'semua' ||
      (moduleScheduleFilter === 'terbuka' && access.isAccessible) ||
      (moduleScheduleFilter === 'terkunci' && !access.isAccessible);
    return matchCategory && matchSchedule;
  });

  const handleOpenSubmit = (asg: Assignment) => {
    soundEngine.playClick();
    setSelectedAssignment(asg);
    setSubmissionType(asg.submissionFormat === 'audio' ? 'audio' : asg.submissionFormat === 'teks' ? 'teks' : 'dokumen');
    setTextSubmission('');
    setUploadedFileName(null);
    setUploadedFileSize(null);
    setAudioRecorded(false);
  };

  const handleTriggerFileInput = () => {
    soundEngine.playClick();
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      soundEngine.playSuccess();
      setUploadedFileName(file.name);
      setUploadedFileSize((file.size / 1024).toFixed(1) + ' KB');
    }
  };

  const handleConfirmSubmit = () => {
    if (!selectedAssignment) return;
    soundEngine.playReward();
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.6 }
    });

    const updatedAll = allAssignments.map(a => {
      if (a.id === selectedAssignment.id) {
        return {
          ...a,
          status: 'sudah_dikumpulkan' as const,
          studentSubmission: {
            submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
            studentName: student.name,
            studentClass: student.gradeLabel,
            textResponse: textSubmission || undefined,
            fileName: uploadedFileName || (submissionType === 'dokumen' ? `Tugas_${student.nickname}_${a.subjectName.replace(/\s+/g, '_')}.pdf` : undefined),
            audioRecorded: submissionType === 'audio' ? true : audioRecorded
          }
        };
      }
      return a;
    });

    setAllAssignments(updatedAll);
    saveStoredAssignments(updatedAll);
    onUpdateStats(1, 15);
    setSelectedAssignment(null);
  };

  const handleVoiceGuide = () => {
    soundEngine.playClick();
    speakInstruction(
      `Assalamu'alaikum ${student.nickname}! Kamu berada di Dasbor Siswa MI Darul Ulum Sidareja. Saat ini ada ${openMaterialsCount} materi yang sedang dibuka sesuai jadwal belajar, dan ${lockedMaterialsCount} materi terkunci menunggu jadwalnya. Kamu juga punya ${studentAssignments.filter(a => a.status === 'belum_selesai').length} tugas yang belum selesai. Semangat belajar ya!`
    );
  };

  const handleListenDaySchedule = (sched: DayLessonSchedule) => {
    soundEngine.playReward();
    const dayLabel = sched.day || sched.dayName || 'ini';
    const sessionDetails = sched.sessions
      .map(s => `Jam ke-${s.period ?? s.periodLabel ?? ''}, ${s.subjectName} bersama ${s.teacherName.split(',')[0]} di ${s.room}.`)
      .join(' ');
    speakInstruction(
      `Jadwal hari ${dayLabel} untuk ${student.gradeLabel}: Kegiatan pagi: ${sched.morningHabit}. Selanjutnya, ${sessionDetails} Semangat belajar ya!`
    );
  };

  const handleListenSingleSession = (s: LessonSession) => {
    soundEngine.playClick();
    speakInstruction(
      `Jam ke-${s.period ?? s.periodLabel ?? ''}, pukul ${s.time ?? s.timeSlot ?? ''}. Pelajaran ${s.subjectName} bersama ${s.teacherName.split(',')[0]} di ${s.room}. Materi: ${s.focusTopic ?? 'Pembahasan tematik'}.`
    );
  };

  const formattedClock = nowTime.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const formattedTodayDate = nowTime.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="space-y-8 pb-12">
      {/* Hidden File Input for Native File Manager */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.xlsx,.txt"
      />

      {/* Unified Student Hero Header */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-950 text-white rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-4xl shadow-inner border border-white/25 shrink-0">
              {student.avatar}
            </div>
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-wider text-emerald-300 uppercase mb-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Portal Belajar Santri · MI Darul Ulum Sidareja</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-serif text-white">
                Assalamu'alaikum, {student.name}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
                {student.gradeLabel} · NIS: <span className="font-mono">{student.nis}</span> · Target Juz 30 ({student.juzProgress}% Selesai)
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleVoiceGuide}
              className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer text-xs active:scale-95"
            >
              <Volume2 className="w-4 h-4" />
              <span>Suara Panduan</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playReward();
                setQuizModalOpen(true);
              }}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl border border-white/20 transition-all flex items-center gap-2 cursor-pointer text-xs"
            >
              <Trophy className="w-4 h-4 text-amber-300" />
              <span>Kuis Bintang</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setCbtModalOpen(true);
              }}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer text-xs"
            >
              <FileCheck className="w-4 h-4 text-slate-950" />
              <span>Simulasi Ujian CBT</span>
            </button>
          </div>
        </div>

        {/* Unified Student Metric Strip */}
        <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="bg-white/10 rounded-xl p-3 border border-white/10">
            <div className="text-emerald-200/80 text-[11px]">Materi Terbuka</div>
            <div className="text-lg font-black text-emerald-300 mt-0.5">
              {openMaterialsCount} / {classMaterials.length} Modul
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 border border-white/10">
            <div className="text-emerald-200/80 text-[11px]">Tugas Kelas {student.grade}</div>
            <div className="text-lg font-black text-white mt-0.5">
              {studentAssignments.filter(a => a.status === 'belum_selesai').length} Belum Selesai
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 border border-white/10">
            <div className="text-emerald-200/80 text-[11px]">Bintang Emas</div>
            <div className="text-lg font-black text-amber-300 mt-0.5 flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-300" />
              <span>{student.stars}</span>
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 border border-white/10">
            <div className="text-emerald-200/80 text-[11px]">Poin Belajar</div>
            <div className="text-lg font-black text-cyan-200 mt-0.5">
              {student.points} XP
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 border border-white/10 col-span-2 sm:col-span-1">
            <div className="text-emerald-200/80 text-[11px]">Istiqomah Ibadah</div>
            <div className="text-lg font-black text-rose-300 mt-0.5 flex items-center gap-1">
              <Flame className="w-4 h-4 fill-rose-300" />
              <span>{student.streakDays} Hari</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Feature Access Strip (Tahfiz, Mutaba'ah, Kurikulum, CBT) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          onClick={() => { soundEngine.playClick(); onNavigateTab('tahfiz'); }}
          className="p-4 rounded-2xl bg-white border border-emerald-200 hover:border-emerald-400 hover:shadow-md transition-all text-left cursor-pointer group flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Mic className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">Setoran Tahfiz</div>
            <div className="text-[11px] text-slate-500 truncate">Rekam hafalan Al-Qur'an</div>
          </div>
        </button>

        <button
          onClick={() => { soundEngine.playClick(); onNavigateTab('mutabaah'); }}
          className="p-4 rounded-2xl bg-white border border-teal-200 hover:border-teal-400 hover:shadow-md transition-all text-left cursor-pointer group flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">Jurnal Ibadah</div>
            <div className="text-[11px] text-slate-500 truncate">Mutaba'ah Shalat & Dhuha</div>
          </div>
        </button>

        <button
          onClick={() => { soundEngine.playClick(); onNavigateTab('kurikulum'); }}
          className="p-4 rounded-2xl bg-white border border-indigo-200 hover:border-indigo-400 hover:shadow-md transition-all text-left cursor-pointer group flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">Semua Mapel Kls {student.grade}</div>
            <div className="text-[11px] text-slate-500 truncate">Silabus Kemenag & Umum</div>
          </div>
        </button>

        <button
          onClick={() => { soundEngine.playClick(); setCbtModalOpen(true); }}
          className="p-4 rounded-2xl bg-white border border-amber-200 hover:border-amber-400 hover:shadow-md transition-all text-left cursor-pointer group flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <FileCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">Simulasi CBT</div>
            <div className="text-[11px] text-slate-500 truncate">Ujian per mapel berwaktu</div>
          </div>
        </button>
      </div>

      {/* Navigation Switcher: Materi Terjadwal vs Tugas vs Jadwal Pelajaran */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3">
        <button
          onClick={() => { soundEngine.playClick(); setActiveView('modul_guru'); }}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeView === 'modul_guru'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Materi Pembelajaran (Sesuai Jadwal)</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
            activeView === 'modul_guru' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
          }`}>
            {openMaterialsCount} Buka
          </span>
        </button>

        <button
          onClick={() => { soundEngine.playClick(); setActiveView('tugas'); }}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeView === 'tugas'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <UploadCloud className="w-4 h-4" />
          <span>Tugas dari Guru ({studentAssignments.length})</span>
        </button>

        <button
          onClick={() => { soundEngine.playClick(); setActiveView('jadwal'); }}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeView === 'jadwal'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Jadwal Pelajaran ({student.gradeLabel})</span>
        </button>
      </div>

      {/* VIEW 1: MATERI PEMBELAJARAN TERKENDALI JADWAL */}
      {activeView === 'modul_guru' && (
        <div className="space-y-5">
          {/* School Schedule Access Policy & Live Clock Banner */}
          <div className="bg-gradient-to-r from-amber-50 via-white to-emerald-50 rounded-2xl border border-amber-200/80 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-slate-900">
                    Pembatasan Waktu Akses Materi Sesuai Jadwal Sekolah
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                    Khusus Kelas {student.grade}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Materi hanya dapat dibuka selama rentang jam pembelajaran yang telah dijadwalkan oleh guru/madrasah. Materi di luar jadwal otomatis terkunci.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-right">
                <div className="text-[10px] font-bold text-slate-400 uppercase">{formattedTodayDate}</div>
                <div className="text-lg font-black font-mono text-emerald-800">{formattedClock} WIB</div>
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 bg-white p-1 rounded-xl border border-slate-200 w-fit">
              <button
                onClick={() => setModuleFilterCategory('semua')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  moduleFilterCategory === 'semua' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Semua Mapel ({classMaterials.length})
              </button>
              <button
                onClick={() => setModuleFilterCategory('kemenag')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  moduleFilterCategory === 'kemenag' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Agama Kemenag ({classMaterials.filter(m => m.category === 'kemenag').length})
              </button>
              <button
                onClick={() => setModuleFilterCategory('umum')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  moduleFilterCategory === 'umum' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Mapel Umum ({classMaterials.filter(m => m.category === 'umum').length})
              </button>
            </div>

            {/* Schedule Status Filter */}
            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 w-fit text-xs font-bold">
              <button
                onClick={() => setModuleScheduleFilter('semua')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  moduleScheduleFilter === 'semua' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Semua Jadwal ({materialsWithAccess.length})
              </button>
              <button
                onClick={() => setModuleScheduleFilter('terbuka')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                  moduleScheduleFilter === 'terbuka' ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Sedang Dibuka ({openMaterialsCount})</span>
              </button>
              <button
                onClick={() => setModuleScheduleFilter('terkunci')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                  moduleScheduleFilter === 'terkunci' ? 'bg-amber-600 text-white' : 'text-amber-700 hover:bg-amber-50'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Terkunci ({lockedMaterialsCount})</span>
              </button>
            </div>
          </div>

          {/* Materials Grid */}
          {filteredMaterials.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
              Tidak ada modul pada kategori atau status jadwal yang dipilih untuk Kelas {student.grade}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMaterials.map(({ material: modul, access }) => {
                const isLocked = !access.isAccessible;
                return (
                  <div
                    key={modul.id}
                    className={`rounded-2xl border p-5 shadow-2xs transition-all flex flex-col justify-between ${
                      isLocked
                        ? 'bg-slate-50/90 border-amber-200/90'
                        : 'bg-white border-emerald-200 hover:border-emerald-400 hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2.5 gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          modul.category === 'kemenag'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                        }`}>
                          {modul.subjectName}
                        </span>

                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                          {modul.format === 'Video' && <Film className="w-3 h-3 text-rose-500" />}
                          {modul.format === 'Dokumen PDF' && <FileText className="w-3 h-3 text-red-500" />}
                          {modul.format === 'Audio MP3' && <Music className="w-3 h-3 text-emerald-500" />}
                          <span>{modul.format}</span>
                        </span>
                      </div>

                      {/* Schedule Status Badge */}
                      <div className={`mb-3 px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border ${
                        access.isAccessible
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          : access.status === 'upcoming'
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-slate-200/80 text-slate-700 border-slate-300'
                      }`}>
                        {access.isAccessible ? (
                          <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{access.badgeLabel}</span>
                      </div>

                      <h3 className="font-bold text-slate-900 text-base mb-1.5 line-clamp-2">
                        {modul.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed mb-3 line-clamp-2">
                        {modul.description}
                      </p>

                      <div className="bg-white/90 rounded-xl p-3 border border-slate-200/80 text-[11px] text-slate-600 space-y-1.5 mb-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">Pengampu:</span>
                          <span className="font-bold text-slate-800 truncate">{modul.teacherName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">Tanggal Akses:</span>
                          <span className="font-semibold text-slate-700">{access.dateText}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">Jam Akses:</span>
                          <span className={`font-mono font-bold ${access.isAccessible ? 'text-emerald-700' : 'text-amber-800'}`}>
                            {access.scheduleWindowText}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200/70 flex items-center gap-2">
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedModule(modul);
                        }}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                          isLocked
                            ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {isLocked ? <Lock className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                        <span>
                          {isLocked
                            ? access.status === 'upcoming'
                              ? `Terkunci · Buka Pukul ${access.startTime}`
                              : 'Terkunci · Jadwal Berakhir'
                            : 'Buka Materi (Akses Langsung)'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: ASSIGNMENTS & MULTI-FORMAT SUBMISSIONS */}
      {activeView === 'tugas' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800 font-serif">
                Daftar Tugas & Penyerahan Mandiri (Kelas {student.grade})
              </h2>
              <p className="text-xs text-slate-500">
                Tugas yang diberikan oleh bapak/ibu guru akan muncul otomatis di sini. Unggah berkas atau kirim uraian jawaban.
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200 self-start sm:self-auto">
              Total {studentAssignments.length} Tugas
            </span>
          </div>

          {studentAssignments.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
              Belum ada tugas yang diberikan oleh guru untuk Kelas {student.grade}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {studentAssignments.map((asg) => (
                <div
                  key={asg.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          asg.category === 'kemenag'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        }`}>
                          {asg.subjectName}
                        </span>
                        {asg.grade === 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            Semua Kelas
                          </span>
                        )}
                      </div>

                      {asg.status === 'dinilai' ? (
                        <span className="text-xs font-bold text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-blue-200 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Dinilai ({asg.studentSubmission?.grade ?? 100})
                        </span>
                      ) : asg.status === 'sudah_dikumpulkan' ? (
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-emerald-200 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Terkumpul
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-amber-200 shrink-0">
                          <Clock className="w-3.5 h-3.5" /> Tenggat: {asg.dueDate}
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-slate-900 text-base mb-1.5">
                      {asg.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed mb-3">
                      {asg.instructions}
                    </p>
                    {asg.createdByTeacher && (
                      <div className="text-[11px] text-slate-500 mb-2">
                        Pemberi Tugas: <strong className="text-slate-700">{asg.createdByTeacher}</strong> · Maks {asg.points} Poin
                      </div>
                    )}

                    {asg.studentSubmission && (
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1 my-3">
                        <div className="font-semibold text-slate-800 flex items-center justify-between">
                          <span>Status Pengumpulan:</span>
                          <span className="text-emerald-700 font-bold">
                            {asg.studentSubmission.grade ? `Nilai: ${asg.studentSubmission.grade}/${asg.points}` : 'Menunggu Penilaian Guru'}
                          </span>
                        </div>
                        {asg.studentSubmission.fileName && (
                          <div className="text-[11px] text-slate-700 font-mono bg-white p-2 rounded-lg border border-slate-200 flex items-center justify-between">
                            <span className="truncate">📎 {asg.studentSubmission.fileName}</span>
                            <span className="text-emerald-600 font-bold text-[10px]">Tersimpan</span>
                          </div>
                        )}
                        {asg.studentSubmission.textResponse && (
                          <div className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200 italic">
                            "{asg.studentSubmission.textResponse}"
                          </div>
                        )}
                        {asg.studentSubmission.feedback && (
                          <div className="text-[11px] text-emerald-800 italic pt-1 border-t border-slate-200">
                            Catatan Guru: "{asg.studentSubmission.feedback}"
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      Format: <strong className="capitalize">{asg.submissionFormat}</strong>
                    </span>

                    {asg.status === 'belum_selesai' ? (
                      <button
                        onClick={() => handleOpenSubmit(asg)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>Kerjakan & Kumpulkan</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenSubmit(asg)}
                        className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                      >
                        Perbarui Jawaban
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: JADWAL PELAJARAN HARIAN & PEKANAN */}
      {activeView === 'jadwal' && (
        <div className="space-y-5 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-2xl shadow-sm shrink-0">
                  📅
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase tracking-wider mb-1">
                    <Sparkles className="w-3 h-3 text-emerald-700" />
                    <span>Kurikulum Madrasah · {student.gradeLabel}</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold font-serif text-slate-900">
                    Jadwal Pelajaran Harian & Pekanan
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    MI Darul Ulum Sidareja · Tahun Ajaran 2026/2027
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeDaySchedule && (
                  <button
                    type="button"
                    onClick={() => handleListenDaySchedule(activeDaySchedule)}
                    className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 rounded-2xl font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dengar Jadwal</span>
                  </button>
                )}

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => { soundEngine.playClick(); setScheduleViewMode('harian'); }}
                    className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      scheduleViewMode === 'harian'
                        ? 'bg-white text-emerald-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Harian</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { soundEngine.playClick(); setScheduleViewMode('pekanan'); }}
                    className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      scheduleViewMode === 'pekanan'
                        ? 'bg-white text-emerald-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Sepekan</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Day Selector Pills */}
            {scheduleViewMode === 'harian' && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {classSchedules.map((item, dIdx) => {
                  const dayLabel = item.day || item.dayName || `Hari ${dIdx + 1}`;
                  const isSelected = dayLabel.toLowerCase() === selectedScheduleDay.toLowerCase();
                  const isToday = dayLabel.toLowerCase() === getTodayDayName().toLowerCase();

                  return (
                    <button
                      key={dayLabel}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedScheduleDay(dayLabel);
                      }}
                      className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-2 ${
                        isSelected
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col text-left">
                        <div className="flex items-center gap-1.5">
                          <span>{dayLabel}</span>
                          {isToday && (
                            <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                              isSelected ? 'bg-amber-400 text-amber-950' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              Hari Ini
                            </span>
                          )}
                        </div>
                        <span className={`text-[10px] font-amiri ${isSelected ? 'text-emerald-100' : 'text-slate-400'}`}>
                          {item.dayArabic}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {scheduleViewMode === 'harian' && (
            <div className="space-y-4">
              {activeDaySchedule?.morningHabit && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl shrink-0">🕌</span>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded-md">
                        Pembiasaan Pagi Madrasah
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-amber-950 mt-0.5">
                        {activeDaySchedule.morningHabit}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeDaySchedule?.sessions.map((session, idx) => (
                  <div
                    key={session.id || session.period || idx}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">
                          {session.periodLabel || `Jam Ke-${session.period ?? idx + 1}`}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{session.time || session.timeSlot || '08.00 WIB'}</span>
                        </span>
                      </div>

                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center text-xl shrink-0 border border-emerald-200">
                          {session.icon || '📖'}
                        </div>
                        <div className="min-w-0">
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                            session.category === 'kemenag'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          }`}>
                            {session.category === 'kemenag' ? 'Kurikulum Kemenag' : 'Mata Pelajaran Umum'}
                          </span>
                          <h3 className="font-bold text-slate-900 text-base leading-snug mt-1">
                            {session.subjectName}
                          </h3>
                        </div>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs mb-4">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider mb-0.5">
                          Fokus Pembelajaran:
                        </span>
                        <p className="font-semibold text-slate-800 leading-relaxed">
                          {session.focusTopic}
                        </p>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400 font-medium">Asatidz:</span>
                          <span className="font-bold text-emerald-950 truncate">{session.teacherName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{session.room}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleListenSingleSession(session)}
                        className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer border border-amber-200"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setActiveView('modul_guru');
                          setModuleFilterCategory(session.category === 'kemenag' ? 'kemenag' : 'umum');
                        }}
                        className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Lihat Materi Terjadwal</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {scheduleViewMode === 'pekanan' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Matriks Jadwal Pelajaran Sepekan Penuh (Senin – Sabtu)
                  </h3>
                  <p className="text-xs text-slate-500">
                    {student.gradeLabel} · Kurikulum Kemenag & Umum
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    window.print();
                  }}
                  className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Cetak Jadwal</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {classSchedules.map((dayPlan, pIdx) => {
                  const dayTitle = dayPlan.day || dayPlan.dayName || `Hari ${pIdx + 1}`;
                  return (
                    <div
                      key={dayTitle}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                        <div>
                          <span className="font-bold text-slate-900 text-sm">{dayTitle}</span>
                          <span className="text-xs font-amiri text-slate-400 ml-1.5">{dayPlan.dayArabic}</span>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {dayPlan.sessions.length} Pelajaran
                        </span>
                      </div>

                      <div className="space-y-2">
                        {dayPlan.sessions.map((s, sIdx) => (
                          <div
                            key={s.id || s.period || sIdx}
                            className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1 shadow-2xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-black text-emerald-900 text-[11px]">
                                {s.subjectName}
                              </span>
                              <span className="text-[10px] text-slate-400">{(s.time || s.timeSlot || '08.00').split(' ')[0]}</span>
                            </div>
                            <div className="text-[11px] text-slate-600 font-medium">
                              {s.teacherName.split(',')[0]}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              📍 {s.room}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive In-App Material Reader Modal (Enforces both Grade & Schedule Lock) */}
      {selectedModule && (
        <MaterialReaderModal
          material={selectedModule}
          isOpen={Boolean(selectedModule)}
          studentGrade={student.grade}
          enforceScheduleLock={true}
          onClose={() => setSelectedModule(null)}
          onComplete={(earnedStars, earnedPoints) => {
            onUpdateStats(earnedStars, earnedPoints);
            setSelectedModule(null);
          }}
        />
      )}

      {/* SUBMISSION MODAL WITH DIRECT NATIVE FILE MANAGER */}
      {selectedAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                  Pengumpulan Tugas Siswa · {student.gradeLabel}
                </span>
                <h3 className="text-base font-bold text-slate-900 font-serif">
                  {selectedAssignment.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAssignment(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Format Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Pilih Format Penyerahan:</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSubmissionType('dokumen')}
                  className={`p-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    submissionType === 'dokumen'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <UploadCloud className="w-4 h-4 text-emerald-600" />
                  <span>Dokumen File</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubmissionType('teks')}
                  className={`p-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    submissionType === 'teks'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>Teks Uraian</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubmissionType('audio')}
                  className={`p-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    submissionType === 'audio'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Mic className="w-4 h-4 text-emerald-600" />
                  <span>Rekaman Suara</span>
                </button>
              </div>
            </div>

            {submissionType === 'dokumen' && (
              <div
                onClick={handleTriggerFileInput}
                className="p-6 border-2 border-dashed border-emerald-300 rounded-2xl text-center space-y-3 bg-emerald-50/30 hover:bg-emerald-50/60 transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto text-emerald-700 group-hover:scale-105 transition-transform">
                  <FolderOpen className="w-6 h-6" />
                </div>
                <div>
                  {uploadedFileName ? (
                    <div className="space-y-1">
                      <span className="font-bold text-emerald-900 block text-sm">
                        📁 Berkas Terpilih: {uploadedFileName}
                      </span>
                      <span className="text-[11px] text-emerald-700 font-mono">
                        Ukuran: {uploadedFileSize || '245 KB'} · Siap Dikirimkan
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span className="font-bold text-slate-800 block text-xs">
                        Klik di sini untuk membuka File Manager HP / Komputer
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Mendukung PDF, Word (.docx), Excel, Powerpoint, dan Gambar JPG/PNG
                      </span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTriggerFileInput();
                  }}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{uploadedFileName ? 'Ganti Berkas' : 'Buka File Manager'}</span>
                </button>
              </div>
            )}

            {submissionType === 'teks' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Tuliskan Jawaban Uraian:</label>
                <textarea
                  rows={5}
                  value={textSubmission}
                  onChange={(e) => setTextSubmission(e.target.value)}
                  placeholder="Ketikkan dalil, jawaban, atau kesimpulan laporan ananda di sini..."
                  className="w-full p-3 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}

            {submissionType === 'audio' && (
              <div className="p-6 border border-emerald-200 rounded-2xl text-center space-y-3 bg-emerald-50/40">
                <Mic className="w-8 h-8 text-emerald-600 mx-auto" />
                <div className="text-xs text-emerald-950 font-semibold">
                  {audioRecorded ? 'Audio bacaan tugas siap dikirim!' : 'Rekam suara penjelasan atau hafalan doa.'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    setAudioRecorded(!audioRecorded);
                  }}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  {audioRecorded ? 'Rekam Ulang' : 'Mulai Rekam Suara'}
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedAssignment(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>Kirimkan Tugas Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gamified Quiz Modal */}
      {quizModalOpen && (
        <GamifiedQuizModal
          isOpen={quizModalOpen}
          onClose={() => setQuizModalOpen(false)}
          onRewardClaim={onUpdateStats}
        />
      )}

      {/* CBT Exam Simulator Modal */}
      {cbtModalOpen && (
        <CbtExamModal
          student={student}
          isOpen={cbtModalOpen}
          onClose={() => setCbtModalOpen(false)}
          onComplete={() => onUpdateStats(2, 25)}
        />
      )}
    </div>
  );
};
