import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Checklist } from "@/components/Checklist";
import { EvidenceText } from "@/components/EvidenceText";
import { ItemCard } from "@/components/ItemCard";
import { PasteBox } from "@/components/PasteBox";
import { QuestionList } from "@/components/QuestionList";
import { COPY } from "@/lib/copy";
import { MOCK_REVIEW_RESPONSE } from "@/lib/mockReviewResponse";

describe("Frontend components", () => {
  it("blocks over-limit submission and supports Ctrl+Enter in PasteBox", () => {
    const onSubmit = vi.fn();
    const onChange = vi.fn();

    const { rerender } = render(
      <PasteBox
        text="Hi, we need a website built"
        isLoading={false}
        validationError={null}
        onChange={onChange}
        onSubmit={onSubmit}
        onClear={vi.fn()}
      />,
    );

    const textarea = screen.getByTestId("paste-textarea");
    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(
      <PasteBox
        text={"a".repeat(5001)}
        isLoading={false}
        validationError={null}
        onChange={onChange}
        onSubmit={onSubmit}
        onClear={vi.fn()}
      />,
    );

    expect(screen.getByTestId("input-error")).toHaveTextContent(COPY.errors.tooLong);
    expect(screen.getByTestId("review-request-button")).toBeDisabled();
  });

  it("highlights matching EvidenceText mark when ItemCard is hovered or focused", async () => {
    const user = userEvent.setup();
    const item = MOCK_REVIEW_RESPONSE.items[0];
    let activeId: string | null = null;

    const { rerender } = render(
      <div>
        <EvidenceText
          text="Hi, we need you to build a website that looks modern"
          items={[item]}
          activeItemId={activeId}
          isLoading={false}
          onActiveItemChange={(id) => {
            activeId = id;
          }}
          onEditRequest={vi.fn()}
          onReReview={vi.fn()}
        />
        <ItemCard
          item={item}
          originalText="Hi, we need you to build a website that looks modern"
          isActive={false}
          onFocusOrHover={(id) => {
            activeId = id;
          }}
          onUpdate={vi.fn()}
          onAccept={vi.fn()}
          onDelete={vi.fn()}
        />
      </div>,
    );

    const card = screen.getByTestId(`item-card-${item.id}`);
    await user.hover(card);
    expect(activeId).toBe(item.id);

    rerender(
      <div>
        <EvidenceText
          text="Hi, we need you to build a website that looks modern"
          items={[item]}
          activeItemId={item.id}
          isLoading={false}
          onActiveItemChange={vi.fn()}
          onEditRequest={vi.fn()}
          onReReview={vi.fn()}
        />
      </div>,
    );
    expect(screen.getByTestId(`evidence-mark-${item.id}`).className).toContain("ring-2");
  });

  it("supports Needs review accept and inline editing on ItemCard", async () => {
    const user = userEvent.setup();
    const onAccept = vi.fn();
    const onUpdate = vi.fn();
    const needsReviewItem = {
      ...MOCK_REVIEW_RESPONSE.items[1],
      needsReview: true,
    };

    render(
      <ItemCard
        item={needsReviewItem}
        originalText="Build a website"
        isActive={false}
        onFocusOrHover={vi.fn()}
        onUpdate={onUpdate}
        onAccept={onAccept}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByTestId(`needs-review-badge-${needsReviewItem.id}`)).toBeInTheDocument();
    await user.click(screen.getByTestId(`accept-item-${needsReviewItem.id}`));
    expect(onAccept).toHaveBeenCalledWith(needsReviewItem.id);

    await user.click(screen.getByTestId(`edit-item-${needsReviewItem.id}`));
    await user.selectOptions(screen.getByTestId("editor-label-select"), "confirmed");
    await user.click(screen.getByTestId("editor-save-button"));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it("renders Checklist ticks and QuestionList reorder/edit controls", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onMove = vi.fn();
    const onEdit = vi.fn();

    render(
      <div>
        <Checklist
          rows={MOCK_REVIEW_RESPONSE.checklist}
          checkedFields={{ scope: true }}
          onToggle={onToggle}
        />
        <QuestionList
          questions={MOCK_REVIEW_RESPONSE.questions.slice(0, 3)}
          onMove={onMove}
          onEdit={onEdit}
          onCopyQuestions={vi.fn()}
        />
      </div>,
    );

    const checkbox = screen.getByTestId("checklist-checkbox-scope") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    await user.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith("scope");

    const firstQ = MOCK_REVIEW_RESPONSE.questions[0];
    await user.click(screen.getByTestId(`question-move-down-${firstQ.id}`));
    expect(onMove).toHaveBeenCalledWith(firstQ.id, "down");

    await user.click(screen.getByTestId(`question-edit-${firstQ.id}`));
    const input = screen.getByTestId(`question-edit-input-${firstQ.id}`);
    await user.clear(input);
    await user.type(input, "Updated question?");
    await user.click(screen.getByTestId(`question-save-${firstQ.id}`));
    expect(onEdit).toHaveBeenCalledWith(firstQ.id, "Updated question?");
  });
});
