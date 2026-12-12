"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EvidenceText } from "@/components/EvidenceText";
import { ExportBar } from "@/components/ExportBar";
import { Header } from "@/components/Header";
import { PasteBox } from "@/components/PasteBox";
import { PrivacyBanner } from "@/components/PrivacyBanner";
import { ReviewPanel } from "@/components/ReviewPanel";
import {
  EmptyState,
  ErrorState,
  FallbackState,
  LoadingState,
} from "@/components/States";
import {
  ToastNotifications,
  type ToastItem,
} from "@/components/ToastNotifications";
import { submitReview } from "@/lib/api/reviewClient";
import { derive } from "@/lib/brief/assemble";
import { COPY, MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/lib/copy";
import {
  copyToClipboard,
  downloadMarkdownFile,
  formatBriefForClipboard,
  formatChecklistForClipboard,
  formatMarkdownExport,
  formatQuestionsForClipboard,
} from "@/lib/export";
import {
  applyQuestionCustomizations,
  type ReviewMode,
  useBriefStore,
} from "@/lib/store";

export default function HomePage() {
  const {
    text,
    mode,
    status,
    errorMessage,
    isFallback,
    isEditingRequest,
    items,
    activeItemId,
    activeTab,
    checkedFields,
    questionOrder,
    questionEdits,
    hasHydrated,
    setText,
    setMode,
    setActiveItemId,
    setActiveTab,
    setIsEditingRequest,
    setLoading,
    setError,
    applyReviewResult,
    updateItem,
    acceptItem,
    deleteItem,
    addItem,
    toggleChecklistField,
    moveQuestion,
    updateQuestionText,
    resetDraft,
  } = useBriefStore();

  const [mounted, setMounted] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showToast = useCallback((message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Re-derive brief, checklist, questions, clarityScore whenever items change
  const derived = useMemo(() => derive(items), [items]);
  const customizedQuestions = useMemo(
    () =>
      applyQuestionCustomizations(
        derived.questions,
        questionOrder,
        questionEdits,
      ),
    [derived.questions, questionOrder, questionEdits],
  );

  const runReview = useCallback(
    async (overrideMode?: ReviewMode) => {
      const targetMode = overrideMode ?? mode;
      if (text.length > MAX_REQUEST_CHARS) {
        setValidationError(COPY.errors.tooLong);
        return;
      }
      if (text.trim().length < MIN_REQUEST_CHARS) {
        setValidationError(COPY.errors.tooShort);
        return;
      }

      setValidationError(null);
      setLoading();

      const result = await submitReview({ text, mode: targetMode });
      if (!result.ok) {
        setError(result.errorMessage);
        return;
      }

      applyReviewResult(result.data, result.isFallback);
    },
    [mode, text, setLoading, setError, applyReviewResult],
  );

  const handleSelectSample = useCallback(
    (sampleText: string) => {
      setText(sampleText);
      setValidationError(null);
      setIsEditingRequest(true);
    },
    [setText, setIsEditingRequest],
  );

  const handleCopyBrief = useCallback(async () => {
    const formatted = formatBriefForClipboard(
      derived.brief,
      derived.clarityScore,
    );
    const ok = await copyToClipboard(formatted);
    if (ok) showToast(COPY.export.toasts.brief);
  }, [derived.brief, derived.clarityScore, showToast]);

  const handleCopyQuestions = useCallback(async () => {
    const formatted = formatQuestionsForClipboard(customizedQuestions);
    const ok = await copyToClipboard(formatted);
    if (ok) showToast(COPY.export.toasts.questions);
  }, [customizedQuestions, showToast]);

  const handleCopyChecklist = useCallback(async () => {
    const formatted = formatChecklistForClipboard(
      derived.checklist,
      checkedFields,
    );
    const ok = await copyToClipboard(formatted);
    if (ok) showToast(COPY.export.toasts.checklist);
  }, [derived.checklist, checkedFields, showToast]);

  const handleDownloadMarkdown = useCallback(() => {
    const markdown = formatMarkdownExport({
      brief: derived.brief,
      clarityScore: derived.clarityScore,
      questions: customizedQuestions,
    });
    downloadMarkdownFile(markdown);
    showToast(COPY.export.toasts.markdown);
  }, [derived.brief, derived.clarityScore, customizedQuestions, showToast]);

  const hasResult = mounted && hasHydrated && status === "done" && items.length > 0;
  const showEvidence = hasResult && !isEditingRequest;

  return (
    <div className="flex min-h-screen flex-col bg-[#F0FDFA]">
      <Header
        mode={mode}
        onModeChange={setMode}
        onSelectSample={handleSelectSample}
      />

      <PrivacyBanner mode={mode} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left panel: Original Request / Evidence Highlights */}
          <section
            aria-label="Client request input and evidence"
            className="rounded-lg border border-[#D3E4E1] bg-white p-4 sm:p-5 lg:sticky lg:top-6 lg:col-span-5 lg:self-start"
          >
            {showEvidence ? (
              <EvidenceText
                text={text}
                items={items}
                activeItemId={activeItemId}
                isLoading={false}
                onActiveItemChange={setActiveItemId}
                onEditRequest={() => setIsEditingRequest(true)}
                onReReview={() => runReview()}
              />
            ) : (
              <PasteBox
                text={mounted ? text : ""}
                isLoading={status === "loading"}
                validationError={validationError}
                onChange={(val) => {
                  setText(val);
                  if (validationError) setValidationError(null);
                }}
                onSubmit={() => runReview()}
                onClear={() => {
                  resetDraft();
                  setValidationError(null);
                }}
              />
            )}
          </section>

          {/* Right panel: Review Output, Clarity Gauge, Tabs */}
          <section
            aria-label="Request review results"
            className="flex flex-col gap-4 lg:col-span-7"
          >
            {isFallback && status === "done" && <FallbackState />}

            {status === "loading" && <LoadingState />}

            {status === "error" && errorMessage && (
              <ErrorState
                message={errorMessage}
                onRetry={() => runReview()}
                onSwitchToRules={() => {
                  setMode("rules");
                  void runReview("rules");
                }}
              />
            )}

            {status !== "loading" && status !== "error" && !hasResult && (
              <EmptyState />
            )}

            {hasResult && (
              <ReviewPanel
                originalText={text}
                items={items}
                brief={derived.brief}
                checklist={derived.checklist}
                questions={customizedQuestions}
                clarityScore={derived.clarityScore}
                activeTab={activeTab}
                activeItemId={activeItemId}
                checkedFields={checkedFields}
                onTabChange={setActiveTab}
                onActiveItemChange={setActiveItemId}
                onUpdateItem={updateItem}
                onAcceptItem={acceptItem}
                onDeleteItem={deleteItem}
                onAddItem={addItem}
                onToggleChecklistField={toggleChecklistField}
                onMoveQuestion={(id, dir) =>
                  moveQuestion(
                    id,
                    dir,
                    customizedQuestions.slice(0, COPY.questions.maxCount).map((q) => q.id),
                  )
                }
                onEditQuestion={updateQuestionText}
                onCopyQuestions={handleCopyQuestions}
              />
            )}
          </section>
        </div>
      </main>

      <ExportBar
        disabled={!hasResult}
        hasDraft={mounted && text.trim().length > 0}
        onCopyBrief={handleCopyBrief}
        onCopyQuestions={handleCopyQuestions}
        onCopyChecklist={handleCopyChecklist}
        onDownloadMarkdown={handleDownloadMarkdown}
      />

      <ToastNotifications toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
