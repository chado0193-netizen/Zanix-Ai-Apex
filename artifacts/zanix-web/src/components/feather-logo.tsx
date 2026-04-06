export default function FeatherLogo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 64 64" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg" 
      className={className} 
      aria-label="Zanix logo"
    >
      <defs>
        <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="hsl(260,84%,75%)" />
          <stop offset="100%" stopColor="hsl(186,100%,60%)" />
        </linearGradient>
      </defs>
      {/* Quill spine */}
      <path d="M13 53 Q28 36 46 10" stroke="url(#logo-grad)" strokeWidth="2.6" strokeLinecap="round" />
      {/* Left barbs */}
      <path d="M46 10 Q39 19 32 26" stroke="url(#logo-grad)" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
      <path d="M42 15 Q35 23 28 29" stroke="url(#logo-grad)" strokeWidth="1.4" strokeLinecap="round" opacity="0.78" />
      <path d="M38 20 Q31 27 25 33" stroke="url(#logo-grad)" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
      <path d="M34 26 Q28 32 22 37" stroke="url(#logo-grad)" strokeWidth="1.0" strokeLinecap="round" opacity="0.52" />
      {/* Right barbs */}
      <path d="M46 10 Q44 21 38 30" stroke="url(#logo-grad)" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <path d="M42 15 Q41 26 35 34" stroke="url(#logo-grad)" strokeWidth="1.3" strokeLinecap="round" opacity="0.72" />
      <path d="M38 20 Q37 30 31 37" stroke="url(#logo-grad)" strokeWidth="1.1" strokeLinecap="round" opacity="0.58" />
      {/* Nib */}
      <path d="M13 53 L9 58" stroke="url(#logo-grad)" strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />
      <circle cx="13" cy="53" r="1.8" fill="url(#logo-grad)" opacity="0.7" />
    </svg>
  );
}
