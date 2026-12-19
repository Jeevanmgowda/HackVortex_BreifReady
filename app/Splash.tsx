// Logo animation when the app or a client link first opens in a tab: the three lines (Missing, Unclear, Confirmed) draw in,
// then the cover fades. Pure CSS, so it runs before React loads; it never takes clicks, and it is skipped with reduced motion,
// in print, and on later loads in the same tab (SPLASH_SCRIPT).
export const SPLASH_SCRIPT = `try{sessionStorage.getItem("briefready-splash")?document.documentElement.dataset.splash="off":sessionStorage.setItem("briefready-splash","1")}catch(e){}`;

export default function Splash() {
  return (
    <div className="splash" aria-hidden="true">
      <svg viewBox="0 0 32 32" className="splash-logo">
        <rect width="32" height="32" rx="8" fill="#0F766E" />
        <path d="M9 6.5h14a3.5 3.5 0 0 1 3.5 3.5v10a3.5 3.5 0 0 1-3.5 3.5H14l-5 4v-4a3.5 3.5 0 0 1-3.5-3.5V10A3.5 3.5 0 0 1 9 6.5Z" fill="#fff" />
        <path className="splash-line" style={{ animationDelay: "0.3s" }} pathLength={1} d="M10 10.5h5" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
        <path className="splash-line" style={{ animationDelay: "0.45s" }} pathLength={1} d="M10 14.2h9" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
        <path className="splash-line" style={{ animationDelay: "0.6s" }} pathLength={1} d="m10 19.3 2 2 4.2-4.2" fill="none" stroke="#15803D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
