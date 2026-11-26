import { CbtExamPackage } from '../types/lms';
import { cbtSubjectList, enrichedMasterCbtQuestions } from '../data/cbtQuestions';

export const CBT_PACKAGES_STORAGE_KEY = 'madrasahku_cbt_packages_v1';
export const CBT_PACKAGES_UPDATED_EVENT = 'madrasahku_cbt_packages_updated';

export function buildDefaultCbtPackages(): CbtExamPackage[] {
  const nowStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  // 10 per-subject packages pre-populated from Bank Soal
  const subjectPackages: CbtExamPackage[] = cbtSubjectList.map((subj) => {
    const matchingIds = enrichedMasterCbtQuestions
      .filter((q) => q.subjectKey === subj.id)
      .map((q) => q.id);

    return {
      id: `pkg_${subj.id}`,
      title: `Simulasi CBT ${subj.name}`,
      subjectKey: subj.id,
      subjectName: subj.name,
      category: subj.category,
      grade: 0, // 0 = Semua Kelas (1-6)
      durationMinutes: subj.durationMinutes,
      questionIds: matchingIds,
      shuffleQuestions: true,
      shuffleOptions: false,
      isActive: true,
      teacherName: subj.teacherName,
      description: subj.description,
      updatedAt: nowStr
    };
  });

  // 1 comprehensive package (3 balanced questions per subject = 30 questions)
  const comprehensiveIds: string[] = [];
  cbtSubjectList.forEach((subj) => {
    const match = enrichedMasterCbtQuestions.filter((q) => q.subjectKey === subj.id);
    comprehensiveIds.push(...match.slice(0, 3).map((q) => q.id));
  });

  const comprehensivePkg: CbtExamPackage = {
    id: 'pkg_all',
    title: 'Simulasi Asesmen Komprehensif (Semua Mapel)',
    subjectKey: 'all',
    subjectName: 'Paket Terpadu (Semua Mapel)',
    category: 'kemenag',
    grade: 0,
    durationMinutes: 30,
    questionIds: comprehensiveIds,
    shuffleQuestions: true,
    shuffleOptions: false,
    isActive: true,
    teacherName: 'Tim Kurikulum MI Darul Ulum',
    description:
      'Ujian latihan gabungan seluruh mata pelajaran (PAI, Bahasa, Matematika, IPAS, PPKn, & SBdP) untuk persiapan Asesmen Madrasah.',
    updatedAt: nowStr
  };

  return [comprehensivePkg, ...subjectPackages];
}

export function getStoredCbtPackages(): CbtExamPackage[] {
  try {
    const raw = localStorage.getItem(CBT_PACKAGES_STORAGE_KEY);
    if (!raw) {
      const defaults = buildDefaultCbtPackages();
      localStorage.setItem(CBT_PACKAGES_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    const defaults = buildDefaultCbtPackages();
    localStorage.setItem(CBT_PACKAGES_STORAGE_KEY, JSON.stringify(defaults));
    return defaults;
  } catch (e) {
    console.error('Failed to read CBT packages from localStorage', e);
    return buildDefaultCbtPackages();
  }
}

export function saveStoredCbtPackages(packages: CbtExamPackage[]): void {
  try {
    localStorage.setItem(CBT_PACKAGES_STORAGE_KEY, JSON.stringify(packages));
    window.dispatchEvent(new Event(CBT_PACKAGES_UPDATED_EVENT));
  } catch (e) {
    console.error('Failed to save CBT packages to localStorage', e);
  }
}

export function removeQuestionIdFromAllCbtPackages(questionId: string): void {
  const current = getStoredCbtPackages();
  let changed = false;
  const updated = current.map((pkg) => {
    if (pkg.questionIds.includes(questionId)) {
      changed = true;
      return {
        ...pkg,
        questionIds: pkg.questionIds.filter((id) => id !== questionId)
      };
    }
    return pkg;
  });
  if (changed) {
    saveStoredCbtPackages(updated);
  }
}

export function resetStoredCbtPackages(): CbtExamPackage[] {
  const defaults = buildDefaultCbtPackages();
  saveStoredCbtPackages(defaults);
  return defaults;
}
