// A receipt split in two. Keep it in sync with icon.svg (the browser tab icon).
export default function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#2b3fd6" />
      <path d="M6 4.5h10v19.5l-1.67-2-1.67 2-1.66-2-1.67 2-1.66-2L6 24z" fill="#fff" />
      <path d="M16 7.5h10v19.5l-1.67-2-1.67 2-1.66-2-1.67 2-1.66-2L16 27z" fill="#ffe14d" />
      <path d="M9 9.5h4M9 13h4M9 16.5h2.5M19 12.5h4M19 16h4M19 19.5h2.5" stroke="#1b2048" strokeWidth="1.6" fill="none" />
    </svg>
  );
}
