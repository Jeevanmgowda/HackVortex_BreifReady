"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DashboardIntro } from "@/components/DashboardIntro";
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
import samplesData from "@/data/samples.json";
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
  const text = useBriefStore((s) => s.text);
  const mode = useBriefStore((s) => s.mode);
  const status = useBriefStore((s) => s.status);
  const errorMessage = useBriefStore((s) => s.errorMessage);
  const isFallback = useBriefStore((s) => s.isFallback);
  const isEditingRequest = useBriefStore((s) => s.isEditingRequest);
  const items = useBriefStore((s) => s.items);
  const activeItemId = useBriefStore((s) => s.activeItemId);
  const activeTab = useBriefStore((s) => s.activeTab);
  const checkedFields = useBriefStore((s) => s.checkedFields);
  const questionOrder = useBriefStore((s) => s.questionOrder);
  const questionEdits = useBriefStore((s) => s.questionEdits);
  const hasHydrated = useBriefStore((s) => s.hasHydrated);

  const setText = useBriefStore((s) => s.setText);
  const setMode = useBriefStore((s) => s.setMode);
  const setActiveItemId = useBriefStore((s) => s.setActiveItemId);
  const setActiveTab = useBriefStore((s) => s.setActiveTab);
  const setIsEditingRequest = useBriefStore((s) => s.setIsEditingRequest);
  const setLoading = useBriefStore((s) => s.setLoading);
  const setError = useBriefStore((s) => s.setError);
  const applyReviewResult = useBriefStore((s) => s.applyReviewResult);
  const updateItem = useBriefStore((s) => s.updateItem);
  const acceptItem = useBriefStore((s) => s.acceptItem);
  const deleteItem = useBriefStore((s) => s.deleteItem);
  const addItem = useBriefStore((s) => s.addItem);
  const toggleChecklistField = useBriefStore((s) => s.toggleChecklistField);
  const moveQuestion = useBriefStore((s) => s.moveQuestion);
  const updateQuestionText = useBriefStore((s) => s.updateQuestionText);
  const resetDraft = useBriefStore((s) => s.resetDraft);

  const [mounted, setMounted] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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

  const handleNewBrief = useCallback(() => {
    resetDraft();
    setValidationError(null);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }, [resetDraft]);

  const handleLoadFirstSample = useCallback(() => {
    const sample = samplesData.samples[0];
    if (!sample) return;
    setText(sample.text);
    setValidationError(null);
    setIsEditingRequest(true);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }, [setText, setIsEditingRequest]);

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

  const hasResult =
    mounted && hasHydrated && status === "done" && items.length > 0;
  const showEvidence = hasResult && !isEditingRequest;
  const hasDraftText = mounted && hasHydrated && text.trim().length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-page text-text-main">
      <Header
        mode={mode}
        hasResult={hasResult}
        onModeChange={setMode}
        onSelectSample={handleSelectSample}
      />

      <PrivacyBanner mode={mode} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1400px] flex-1 px-3 py-5 sm:px-6 lg:px-8"
      >
        <DashboardIntro
          hasResult={hasResult}
          hasDraftText={hasDraftText}
          textLength={text.length}
          items={items}
          clarityScore={derived.clarityScore}
          onNewBrief={handleNewBrief}
          onLoadFirstSample={handleLoadFirstSample}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left panel: Original Request / Evidence Highlights */}
          <section
            id="request-panel"
            aria-label="Client request input and evidence"
            className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-5 lg:sticky lg:top-6 lg:col-span-5 lg:self-start"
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
                inputRef={textareaRef}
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
            id="review-panel"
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
                    customizedQuestions
                      .slice(0, COPY.questions.maxCount)
                      .map((q) => q.id),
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
        hasDraft={hasDraftText}
        onCopyBrief={handleCopyBrief}
        onCopyQuestions={handleCopyQuestions}
        onCopyChecklist={handleCopyChecklist}
        onDownloadMarkdown={handleDownloadMarkdown}
      />

      <ToastNotifications toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
