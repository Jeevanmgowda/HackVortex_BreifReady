export const MAX_REQUEST_CHARS = 5000;
export const MIN_REQUEST_CHARS = 10;

export const COPY = {
  header: {
    appName: "BriefReady",
    modeHybrid: "Hybrid",
    modeRules: "Rules only",
    samplesMenu: "Try a sample",
  },
  banner: {
    hybrid:
      "Draft for review: check every item before sending. In Hybrid mode the text is sent to an AI provider.",
    rules:
      "Draft for review: check every item before sending. Rules-only mode runs entirely in your browser.",
  },
  empty: {
    placeholder: "Paste the client's message here, exactly as they sent it.",
    privacyTip: "Tip: remove names, phone numbers and emails before pasting.",
    counter: (n: number) => `${n} / ${MAX_REQUEST_CHARS}`,
    submitButton: "Review request",
    editRequestButton: "Edit request",
    reReviewButton: "Review again",
    clearButton: "Clear",
    emptyTitle: "Ready to review a client request",
    emptyBody:
      "Paste a message on the left or pick a sample request above to extract confirmed facts, vague wording, missing decisions, and client questions.",
  },
  loading: {
    message: "Reading the request...",
  },
  result: {
    clarityLabel: (n: number): string => {
      if (n >= 80) return `Clarity ${n}/100: ready to quote`;
      if (n >= 40) return `Clarity ${n}/100: needs a few answers`;
      return `Clarity ${n}/100: not ready to quote`;
    },
    clarityBandShort: (n: number): string => {
      if (n >= 80) return "Ready to quote";
      if (n >= 40) return "Needs a few answers";
      return "Not ready to quote";
    },
    badges: {
      confirmed: "Confirmed",
      unclear: "Unclear",
      missing: "Missing",
    },
    missingValue: "To be confirmed",
    tabs: {
      items: "Items",
      brief: "Brief",
      checklist: "Checklist",
      questions: "Questions",
    },
  },
  needsReview: {
    badge: "Needs review",
    explanation:
      "We could not find this exact wording in the request. Check it before you use it.",
    acceptButton: "Accept",
    editButton: "Edit",
  },
  fallback: {
    message: "AI is unavailable, so BriefReady is running in rules-only mode.",
  },
  errors: {
    tooLong: "This request is over 5,000 characters. Shorten it and try again.",
    tooShort: "Paste at least a sentence so there is something to review.",
    serverError:
      "Something went wrong. Your text is still here; try again, or switch to Rules only.",
  },
  export: {
    copyBrief: "Copy brief",
    copyQuestions: "Copy questions",
    copyChecklist: "Copy checklist",
    downloadMd: "Download .md",
    toasts: {
      brief: "Brief copied",
      questions: "Questions copied",
      checklist: "Checklist copied",
      markdown: "Copied as Markdown",
    },
    draftStatus: "Draft saved in this browser",
  },
  questions: {
    introLine:
      "Thanks for reaching out. A few quick questions so I can give you an accurate quote:",
    maxCount: 8,
  },
} as const;
