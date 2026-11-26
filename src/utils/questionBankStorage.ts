import {
  CbtQuestionItem,
  enrichedMasterCbtQuestions,
  getDefaultQuestionGrade,
  getDefaultQuestionDifficulty
} from '../data/cbtQuestions';

export const QUESTION_BANK_STORAGE_KEY = 'madrasahku_question_bank_v1';
export const QUESTION_BANK_UPDATED_EVENT = 'madrasahku_question_bank_updated';

export function getStoredQuestionBank(): CbtQuestionItem[] {
  try {
    const raw = localStorage.getItem(QUESTION_BANK_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(QUESTION_BANK_STORAGE_KEY, JSON.stringify(enrichedMasterCbtQuestions));
      return enrichedMasterCbtQuestions;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((q, idx) => ({
        ...q,
        grade: q.grade !== undefined ? Number(q.grade) : getDefaultQuestionGrade(q.id || `q_${idx}`, idx),
        difficulty: q.difficulty || getDefaultQuestionDifficulty(idx),
        options: Array.isArray(q.options) && q.options.length > 0 ? q.options : ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D'],
        correct: typeof q.correct === 'number' ? q.correct : 0
      }));
    }
    localStorage.setItem(QUESTION_BANK_STORAGE_KEY, JSON.stringify(enrichedMasterCbtQuestions));
    return enrichedMasterCbtQuestions;
  } catch (e) {
    console.error('Failed to read question bank from localStorage', e);
    return enrichedMasterCbtQuestions;
  }
}

export function saveStoredQuestionBank(questions: CbtQuestionItem[]): void {
  try {
    localStorage.setItem(QUESTION_BANK_STORAGE_KEY, JSON.stringify(questions));
    window.dispatchEvent(new Event(QUESTION_BANK_UPDATED_EVENT));
  } catch (e) {
    console.error('Failed to save question bank to localStorage', e);
  }
}

export function resetStoredQuestionBank(): CbtQuestionItem[] {
  saveStoredQuestionBank(enrichedMasterCbtQuestions);
  return enrichedMasterCbtQuestions;
}
