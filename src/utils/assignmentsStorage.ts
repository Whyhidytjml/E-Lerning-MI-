import { Assignment } from '../types/lms';
import { mockAssignments } from '../data/mockData';

export const ASSIGNMENTS_STORAGE_KEY = 'madrasahku_assignments';
export const ASSIGNMENTS_UPDATED_EVENT = 'madrasahku_assignments_updated';

export const getStoredAssignments = (): Assignment[] => {
  try {
    const raw = localStorage.getItem(ASSIGNMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error loading assignments from localStorage:', err);
  }
  return mockAssignments;
};

export const saveStoredAssignments = (assignments: Assignment[]): void => {
  try {
    localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(assignments));
    window.dispatchEvent(new CustomEvent(ASSIGNMENTS_UPDATED_EVENT, { detail: assignments }));
  } catch (err) {
    console.error('Error saving assignments to localStorage:', err);
  }
};
