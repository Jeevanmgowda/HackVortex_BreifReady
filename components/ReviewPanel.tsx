"use client";

import { useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { Brief, ChecklistRow, Item, Label, Question } from "@/lib/schema";
import type { ReviewTab } from "@/lib/store";
import { cn } from "@/lib/utils";
import { CHECKLIST_SPEC_BY_FIELD } from "@/lib/verify";
import { BriefView } from "./BriefView";
import { Checklist } from "./Checklist";
import { ClarityGauge } from "./ClarityGauge";
import { ItemCard } from "./ItemCard";
import { ItemEditor } from "./ItemEditor";
import { QuestionList } from "./QuestionList";

interface ReviewPanelProps {
  originalText: string;
  items: Item[];
  brief: Brief;
  checklist: ChecklistRow[];
  questions: Question[];
  clarityScore: number;
  activeTab: ReviewTab;
  activeItemId: string | null;
  checkedFields: Record<string, boolean>;
  onTabChange: (tab: ReviewTab) => void;
  onActiveItemChange: (id: string | null) => void;
  onUpdateItem: (id: string, patch: Partial<Item>) => void;
  onAcceptItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (item: Item) => void;
  onToggleChecklistField: (field: string) => void;
  onMoveQuestion: (id: string, direction: "up" | "down") => void;
  onEditQuestion: (id: string, nextText: string) => void;
  onCopyQuestions: () => void;
}

const LABEL_PRIORITY: Record<Label, number> = {
  missing: 0,
  unclear: 1,
  confirmed: 2,
};

const TABS: readonly { id: ReviewTab; label: string }[] = [
  { id: "items", label: COPY.result.tabs.items },
  { id: "brief", label: COPY.result.tabs.brief },
  { id: "checklist", label: COPY.result.tabs.checklist },
  { id: "questions", label: COPY.result.tabs.questions },
];

export function ReviewPanel({
  originalText,
  items,
  brief,
  checklist,
  questions,
  clarityScore,
  activeTab,
  activeItemId,
  checkedFields,
  onTabChange,
  onActiveItemChange,
  onUpdateItem,
  onAcceptItem,
  onDeleteItem,
  onAddItem,
  onToggleChecklistField,
  onMoveQuestion,
  onEditQuestion,
  onCopyQuestions,
}: ReviewPanelProps) {
  const [addingItem, setAddingItem] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const sortedItems = useMemo(
    () =>
      [...items].sort(
        (a, b) => LABEL_PRIORITY[a.label] - LABEL_PRIORITY[b.label],
      ),
    [items],
  );

  const visibleQuestionCount = Math.min(questions.length, COPY.questions.maxCount);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      onTabChange(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div data-testid="review-panel" className="flex flex-col gap-4">
      <ClarityGauge score={clarityScore} />

      <div
        role="tablist"
        aria-label="Review sections"
        className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-1.5 shadow-card sm:flex"
      >
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.id;
          const displayLabel =
            tab.id === "questions"
              ? `${tab.label} (${visibleQuestionCount})`
              : tab.id === "items"
                ? `${tab.label} (${items.length})`
                : tab.label;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`tabpanel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              data-testid={`tab-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={cn(
                "min-h-[44px] flex-1 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors sm:px-3 sm:text-sm",
                isSelected
                  ? "bg-primary text-primary-fg shadow-sm"
                  : "text-text-muted hover:bg-surface-secondary hover:text-text-main",
              )}
            >
              {displayLabel}
            </button>
          );
        })}
      </div>

      {activeTab === "items" && (
        <div
          role="tabpanel"
          id="tabpanel-items"
          aria-labelledby="tab-items"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-text-muted">
              Missing first, then Unclear, then Confirmed
            </span>
            <button
              type="button"
              data-testid="add-item-button"
              onClick={() => setAddingItem(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-primary transition-colors hover:bg-surface-secondary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add item</span>
            </button>
          </div>

          {addingItem && (
            <ItemEditor
              originalText={originalText}
              onSave={(patch) => {
                const spec = CHECKLIST_SPEC_BY_FIELD[patch.field];
                const newItem: Item = {
                  id: `item_custom_${Date.now()}`,
                  field: patch.field,
                  label: patch.label,
                  quote: patch.quote,
                  reason: patch.reason,
                  question: patch.question,
                  impact: spec?.defaultImpact ?? "scope",
                  needsReview:
                    patch.label !== "missing" &&
                    (!patch.quote || !originalText.includes(patch.quote)),
                };
                onAddItem(newItem);
                setAddingItem(false);
              }}
              onCancel={() => setAddingItem(false)}
            />
          )}

          {sortedItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              originalText={originalText}
              isActive={activeItemId === item.id}
              onFocusOrHover={onActiveItemChange}
              onUpdate={onUpdateItem}
              onAccept={onAcceptItem}
              onDelete={onDeleteItem}
            />
          ))}
        </div>
      )}

      {activeTab === "brief" && (
        <div
          role="tabpanel"
          id="tabpanel-brief"
          aria-labelledby="tab-brief"
        >
          <BriefView brief={brief} />
        </div>
      )}

      {activeTab === "checklist" && (
        <div
          role="tabpanel"
          id="tabpanel-checklist"
          aria-labelledby="tab-checklist"
        >
          <Checklist
            rows={checklist}
            checkedFields={checkedFields}
            onToggle={onToggleChecklistField}
          />
        </div>
      )}

      {activeTab === "questions" && (
        <div
          role="tabpanel"
          id="tabpanel-questions"
          aria-labelledby="tab-questions"
        >
          <QuestionList
            questions={questions}
            onMove={onMoveQuestion}
            onEdit={onEditQuestion}
            onCopyQuestions={onCopyQuestions}
          />
        </div>
      )}
    </div>
  );
}
