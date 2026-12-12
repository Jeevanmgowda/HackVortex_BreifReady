import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { Item, Question, ReviewResponse } from "@/lib/schema";
import { verifyQuotes } from "@/lib/verify";

export type ReviewMode = "hybrid" | "rules";
export type ReviewStatus = "idle" | "loading" | "done" | "error";
export type ReviewTab = "items" | "brief" | "checklist" | "questions";

export interface BriefReadyState {
  text: string;
  mode: ReviewMode;
  modeUsed: ReviewMode | null;
  status: ReviewStatus;
  errorMessage: string | null;
  isFallback: boolean;
  isEditingRequest: boolean;
  items: Item[];
  activeItemId: string | null;
  activeTab: ReviewTab;
  checkedFields: Record<string, boolean>;
  questionOrder: string[];
  questionEdits: Record<string, string>;
  hasHydrated: boolean;

  setHasHydrated: (hydrated: boolean) => void;
  setText: (text: string) => void;
  setMode: (mode: ReviewMode) => void;
  setActiveItemId: (id: string | null) => void;
  setActiveTab: (tab: ReviewTab) => void;
  setIsEditingRequest: (editing: boolean) => void;
  setLoading: () => void;
  setError: (message: string) => void;
  applyReviewResult: (response: ReviewResponse, isFallback: boolean) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  acceptItem: (id: string) => void;
  deleteItem: (id: string) => void;
  addItem: (item: Item) => void;
  toggleChecklistField: (field: string) => void;
  moveQuestion: (id: string, direction: "up" | "down", orderedIds: string[]) => void;
  updateQuestionText: (id: string, question: string) => void;
  resetDraft: () => void;
}

/**
 * Debounced localStorage adapter so rapid typing / edits don't thrash storage,
 * while remaining safe during Next.js SSR.
 */
function createDebouncedLocalStorage(delayMs = 250): StateStorage {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    getItem: (name: string): string | null => {
      if (typeof window === "undefined") return null;
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name: string, value: string): void => {
      if (typeof window === "undefined") return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          window.localStorage.setItem(name, value);
        } catch {
          // Ignore storage quota errors
        }
      }, delayMs);
    },
    removeItem: (name: string): void => {
      if (typeof window === "undefined") return;
      if (timer) clearTimeout(timer);
      try {
        window.localStorage.removeItem(name);
      } catch {
        // Ignore
      }
    },
  };
}

/**
 * Applies user-persisted question ordering and inline edits on top of derived questions.
 */
export function applyQuestionCustomizations(
  derivedQuestions: Question[],
  questionOrder: string[],
  questionEdits: Record<string, string>,
): Question[] {
  const edited = derivedQuestions.map((q) => ({
    ...q,
    question: questionEdits[q.id] ?? q.question,
  }));

  if (questionOrder.length === 0) return edited;

  const orderIndex = new Map(questionOrder.map((id, index) => [id, index]));
  return [...edited].sort((a, b) => {
    const idxA = orderIndex.get(a.id);
    const idxB = orderIndex.get(b.id);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return 0;
  });
}

export const useBriefStore = create<BriefReadyState>()(
  persist(
    (set) => ({
      text: "",
      mode: "hybrid",
      modeUsed: null,
      status: "idle",
      errorMessage: null,
      isFallback: false,
      isEditingRequest: true,
      items: [],
      activeItemId: null,
      activeTab: "items",
      checkedFields: {},
      questionOrder: [],
      questionEdits: {},
      hasHydrated: false,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      setText: (text) => set({ text, errorMessage: null }),
      setMode: (mode) => set({ mode }),
      setActiveItemId: (activeItemId) => set({ activeItemId }),
      setActiveTab: (activeTab) => set({ activeTab }),
      setIsEditingRequest: (isEditingRequest) => set({ isEditingRequest }),

      setLoading: () =>
        set({
          status: "loading",
          errorMessage: null,
          isFallback: false,
        }),

      setError: (errorMessage) =>
        set({
          status: "error",
          errorMessage,
        }),

      applyReviewResult: (response, isFallback) =>
        set({
          items: response.items,
          modeUsed: response.modeUsed,
          status: "done",
          errorMessage: null,
          isFallback,
          isEditingRequest: false,
          activeItemId: null,
          questionOrder: response.questions.map((q) => q.id),
          questionEdits: {},
        }),

      updateItem: (id, patch) =>
        set((state) => ({
          items: state.items.map((item) => {
            if (item.id !== id) return item;
            const merged: Item = { ...item, ...patch };
            if (merged.label === "missing") {
              return { ...merged, quote: null, needsReview: false };
            }
            if (patch.quote !== undefined) {
              const [verified] = verifyQuotes([merged], state.text);
              return verified;
            }
            return merged;
          }),
        })),

      acceptItem: (id) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, needsReview: false } : item,
          ),
        })),

      deleteItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
          activeItemId: state.activeItemId === id ? null : state.activeItemId,
        })),

      addItem: (item) =>
        set((state) => ({
          items: [...state.items, item],
        })),

      toggleChecklistField: (field) =>
        set((state) => ({
          checkedFields: {
            ...state.checkedFields,
            [field]: !state.checkedFields[field],
          },
        })),

      moveQuestion: (id, direction, orderedIds) =>
        set(() => {
          const currentIndex = orderedIds.indexOf(id);
          if (currentIndex === -1) return {};
          const targetIndex =
            direction === "up" ? currentIndex - 1 : currentIndex + 1;
          if (targetIndex < 0 || targetIndex >= orderedIds.length) return {};

          const nextOrder = [...orderedIds];
          const [moved] = nextOrder.splice(currentIndex, 1);
          nextOrder.splice(targetIndex, 0, moved);
          return { questionOrder: nextOrder };
        }),

      updateQuestionText: (id, question) =>
        set((state) => ({
          questionEdits: {
            ...state.questionEdits,
            [id]: question,
          },
        })),

      resetDraft: () =>
        set({
          text: "",
          modeUsed: null,
          status: "idle",
          errorMessage: null,
          isFallback: false,
          isEditingRequest: true,
          items: [],
          activeItemId: null,
          activeTab: "items",
          checkedFields: {},
          questionOrder: [],
          questionEdits: {},
        }),
    }),
    {
      name: "briefready-draft",
      storage: createJSONStorage(() => createDebouncedLocalStorage(250)),
      partialize: (state) => ({
        text: state.text,
        mode: state.mode,
        modeUsed: state.modeUsed,
        status: state.status === "loading" ? "idle" : state.status,
        isEditingRequest: state.isEditingRequest,
        items: state.items,
        activeTab: state.activeTab,
        checkedFields: state.checkedFields,
        questionOrder: state.questionOrder,
        questionEdits: state.questionEdits,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
