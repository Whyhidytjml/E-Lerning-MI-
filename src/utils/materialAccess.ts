import { LearningMaterial } from '../types/lms';

export interface MaterialAccessResult {
  isAccessible: boolean;
  status: 'open' | 'upcoming' | 'expired' | 'draft';
  badgeLabel: string;
  reason: string;
  scheduleWindowText: string;
  dateText: string;
  startTime: string;
  endTime: string;
  remainingMinutes?: number;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

export const formatLocalIsoDate = (date: Date): string => {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

export const getOffsetLocalIsoDate = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatLocalIsoDate(d);
};

export const getActiveDemoWindow = (): { date: string; startTime: string; endTime: string; label: string } => {
  const now = new Date();
  const h = now.getHours();
  const startH = Math.max(0, h - 1);
  const endH = Math.min(23, h + 2);
  const endMin = h >= 22 ? '59' : '00';
  const startTime = `${pad2(startH)}:00`;
  const endTime = `${pad2(endH)}:${endMin}`;
  return {
    date: formatLocalIsoDate(now),
    startTime,
    endTime,
    label: `${startTime} - ${endTime} WIB`
  };
};

export const getUpcomingDemoWindow = (): { date: string; startTime: string; endTime: string; label: string } => {
  const now = new Date();
  const h = now.getHours();
  if (h < 20) {
    const startTime = `${pad2(h + 2)}:00`;
    const endTime = `${pad2(Math.min(23, h + 4))}:00`;
    return {
      date: formatLocalIsoDate(now),
      startTime,
      endTime,
      label: `${startTime} - ${endTime} WIB`
    };
  }
  return {
    date: getOffsetLocalIsoDate(1),
    startTime: '07:30',
    endTime: '09:00',
    label: '07:30 - 09:00 WIB'
  };
};

export const formatIndonesianDate = (isoDate: string): string => {
  if (!isoDate) return '-';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

export const extractAccessTimeRange = (material: LearningMaterial): { startTime: string; endTime: string } => {
  if (material.accessStartTime && material.accessEndTime) {
    return {
      startTime: material.accessStartTime,
      endTime: material.accessEndTime
    };
  }

  // Try parsing from scheduledTime e.g. "07:30 - 09:00 WIB" or "07:30 WIB"
  const matches = (material.scheduledTime || '').match(/\d{1,2}[:.]\d{2}/g);
  if (matches && matches.length >= 2) {
    return {
      startTime: matches[0].replace('.', ':').padStart(5, '0'),
      endTime: matches[1].replace('.', ':').padStart(5, '0')
    };
  }
  if (matches && matches.length === 1) {
    const start = matches[0].replace('.', ':').padStart(5, '0');
    const [sh, sm] = start.split(':').map(Number);
    const endH = Math.min(23, sh + 2);
    return {
      startTime: start,
      endTime: `${pad2(endH)}:${pad2(sm || 0)}`
    };
  }

  return {
    startTime: '07:30',
    endTime: '09:30'
  };
};

const parseLocalDateTime = (isoDate: string, timeHHMM: string): Date | null => {
  const dateParts = (isoDate || '').split('-').map(Number);
  const timeParts = (timeHHMM || '').split(':').map(Number);
  if (dateParts.length !== 3 || dateParts.some(isNaN)) return null;
  if (timeParts.length < 2 || timeParts.some(isNaN)) return null;
  return new Date(dateParts[0], dateParts[1] - 1, dateParts[2], timeParts[0], timeParts[1], 0, 0);
};

export const checkMaterialScheduleAccess = (
  material: LearningMaterial,
  now: Date = new Date()
): MaterialAccessResult => {
  const { startTime, endTime } = extractAccessTimeRange(material);
  const scheduleWindowText = `${startTime} - ${endTime} WIB`;
  const dateText = formatIndonesianDate(material.scheduledDate);

  if (material.status === 'Draf') {
    return {
      isAccessible: false,
      status: 'draft',
      badgeLabel: 'Belum Diterbitkan (Draf)',
      reason: 'Materi masih dalam tahap penyusunan oleh guru dan belum dijadwalkan untuk dibuka oleh siswa.',
      scheduleWindowText,
      dateText,
      startTime,
      endTime
    };
  }

  const startDt = parseLocalDateTime(material.scheduledDate, startTime);
  const endDt = parseLocalDateTime(material.scheduledDate, endTime);

  if (!startDt || !endDt) {
    return {
      isAccessible: true,
      status: 'open',
      badgeLabel: 'Dibuka Sesuai Jadwal',
      reason: 'Materi aktif sesuai jadwal pembelajaran.',
      scheduleWindowText,
      dateText,
      startTime,
      endTime
    };
  }

  const nowMs = now.getTime();
  const startMs = startDt.getTime();
  const endMs = endDt.getTime();

  if (nowMs < startMs) {
    const diffMins = Math.max(1, Math.ceil((startMs - nowMs) / 60000));
    const waitLabel =
      diffMins >= 1440
        ? `Dibuka ${Math.floor(diffMins / 1440)} hari lagi`
        : diffMins >= 60
        ? `Dibuka ${Math.floor(diffMins / 60)} jam ${diffMins % 60} mnt lagi`
        : `Dibuka ${diffMins} menit lagi`;

    return {
      isAccessible: false,
      status: 'upcoming',
      badgeLabel: `Terkunci · ${waitLabel}`,
      reason: `Materi baru dapat diakses pada ${dateText}, pukul ${scheduleWindowText} sesuai jadwal pembelajaran dari guru/sekolah.`,
      scheduleWindowText,
      dateText,
      startTime,
      endTime
    };
  }

  if (nowMs > endMs) {
    return {
      isAccessible: false,
      status: 'expired',
      badgeLabel: 'Terkunci · Waktu Akses Berakhir',
      reason: `Waktu pembelajaran untuk materi ini (${dateText}, pukul ${scheduleWindowText}) telah berakhir. Silakan hubungi guru apabila membutuhkan akses susulan.`,
      scheduleWindowText,
      dateText,
      startTime,
      endTime
    };
  }

  const remainingMinutes = Math.max(1, Math.ceil((endMs - nowMs) / 60000));
  return {
    isAccessible: true,
    status: 'open',
    badgeLabel: `Dibuka Sesuai Jadwal · Sisa ${remainingMinutes} Menit`,
    reason: `Sesi belajar sedang aktif hingga pukul ${endTime} WIB.`,
    scheduleWindowText,
    dateText,
    startTime,
    endTime,
    remainingMinutes
  };
};
