import { MutabaahEntry } from '../types/lms';
import { mockMutabaahToday, mockStudents } from '../data/mockData';

const STORAGE_KEY = 'madrasahku_mutabaah_entries';
export const MUTABAAH_UPDATED_EVENT = 'madrasahku_mutabaah_updated';

function createInitialEntryForStudent(studentId: string): MutabaahEntry {
  if (studentId === mockMutabaahToday.studentId) {
    return {
      ...mockMutabaahToday,
      parentSignerName: mockMutabaahToday.parentSignature ? 'Bunda Aisyah / Ayah Zulkifli' : undefined,
      parentSignedAt: mockMutabaahToday.parentSignature ? '2026-11-04 06:15' : undefined,
      updatedAt: '2026-11-04 06:15'
    };
  }

  const student = mockStudents.find((s) => s.id === studentId);
  const defaultSurah = student?.currentSurah || 'Surah Juz 30';

  if (studentId === 'std_02') {
    return {
      id: 'mut_today_02',
      studentId: 'std_02',
      date: '2026-11-04',
      shalat: {
        subuh: 'munfarid',
        dzuhur: 'masjid',
        ashar: 'munfarid',
        maghrib: 'masjid',
        isya: 'munfarid'
      },
      sunnah: {
        dhuha: true,
        tahajjud: false,
        sedekahSubuh: true,
        rawatib: true
      },
      tilawah: {
        completed: true,
        type: "Al-Qur'an",
        detail: `Juz 30: ${defaultSurah}`
      },
      akhlakHarian: {
        bantuOrangTua: true,
        doaHarian: true,
        adabMakan: true
      },
      parentSignature: false,
      parentNotes: '',
      teacherValidated: false,
      updatedAt: '2026-11-04 06:30'
    };
  }

  return {
    id: `mut_today_${studentId}`,
    studentId,
    date: '2026-11-04',
    shalat: {
      subuh: 'masjid',
      dzuhur: 'masjid',
      ashar: 'munfarid',
      maghrib: 'masjid',
      isya: 'munfarid'
    },
    sunnah: {
      dhuha: true,
      tahajjud: false,
      sedekahSubuh: false,
      rawatib: true
    },
    tilawah: {
      completed: false,
      type: "Al-Qur'an",
      detail: defaultSurah
    },
    akhlakHarian: {
      bantuOrangTua: true,
      doaHarian: true,
      adabMakan: true
    },
    parentSignature: false,
    parentNotes: '',
    teacherValidated: false,
    updatedAt: '2026-11-04 06:30'
  };
}

function getDefaultEntriesMap(): Record<string, MutabaahEntry> {
  const map: Record<string, MutabaahEntry> = {};
  mockStudents.forEach((s) => {
    map[s.id] = createInitialEntryForStudent(s.id);
  });
  return map;
}

export function getAllMutabaahEntries(): Record<string, MutabaahEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, MutabaahEntry>;
      if (parsed && typeof parsed === 'object') {
        const defaults = getDefaultEntriesMap();
        return { ...defaults, ...parsed };
      }
    }
  } catch (e) {}
  return getDefaultEntriesMap();
}

export function getStudentMutabaah(studentId: string): MutabaahEntry {
  const all = getAllMutabaahEntries();
  return all[studentId] || createInitialEntryForStudent(studentId);
}

export function saveStudentMutabaah(
  studentId: string,
  updater: MutabaahEntry | ((prev: MutabaahEntry) => MutabaahEntry)
): MutabaahEntry {
  const all = getAllMutabaahEntries();
  const prev = all[studentId] || createInitialEntryForStudent(studentId);
  const next = typeof updater === 'function' ? updater(prev) : updater;
  const enriched: MutabaahEntry = {
    ...next,
    studentId,
    updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
  };
  const updatedAll = {
    ...all,
    [studentId]: enriched
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedAll));
    window.dispatchEvent(
      new CustomEvent(MUTABAAH_UPDATED_EVENT, { detail: { studentId, entry: enriched } })
    );
  } catch (e) {}
  return enriched;
}
