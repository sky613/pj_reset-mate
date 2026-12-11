export function Room() {
  return <svg className="room" viewBox="0 0 540 242" role="img" aria-label="달빛과 작은 조명이 비치는 저녁 방">
    <defs>
      <linearGradient id="wall" x1="0%" y1="0%" x2="0%" y2="100%"><stop stopColor="#34485b" /><stop offset="1" stopColor="#243445" /></linearGradient>
      <radialGradient id="lamp-glow"><stop stopColor="#f0c68b" stopOpacity=".5" /><stop offset="1" stopColor="#f0c68b" stopOpacity="0" /></radialGradient>
    </defs>
    <path fill="url(#wall)" d="M0 0h540v242H0z" />
    <path fill="#1d2a3a" d="M0 181h540v61H0z" />
    <path stroke="#506377" opacity=".45" d="M0 181h540m-540 42h540" />
    <rect x="41" y="27" width="187" height="110" rx="9" fill="#172334" stroke="#778995" strokeWidth="4" />
    <path fill="#263b54" d="M45 32h179v100H45z" />
    <circle cx="90" cy="65" r="14" fill="#ebd3a5" />
    <circle cx="96" cy="59" r="13" fill="#263b54" />
    <path fill="#314c60" d="M45 113q22-22 47-9t49 5q31-26 83-17v40H45z" />
    <path stroke="#82949b" strokeWidth="3" d="M135 30v102M44 84h180" />
    <path fill="#536a76" d="M33 136h204v8H33z" />
    <ellipse cx="348" cy="211" rx="150" ry="15" fill="#394657" />
    <circle cx="452" cy="91" r="91" fill="url(#lamp-glow)" />
    <path stroke="#dda96f" strokeWidth="4" d="M454 88v99m-23 1h46" />
    <path fill="#e0b47b" d="M430 50h47l14 38h-75z" />
    <path fill="#f0cc94" d="M416 84h75v5h-75z" />
    <path fill="#455b57" d="M253 123q0-12 12-12h112q13 0 13 12v62H253z" />
    <path fill="#799486" d="M260 127q0-8 8-8h44q9 0 9 8v31h-61zm67 0q0-8 8-8h39q8 0 8 8v31h-55z" />
    <path fill="#a8c3ad" d="M247 144q-7 0-7 8v26q0 9 8 9h145q8 0 8-9v-26q0-8-8-8h-10q-6 0-6 8v9H264v-9q0-8-8-8z" />
    <path stroke="#a8c3ad" strokeWidth="5" d="M255 186v11m129-11v11" />
    <path fill="#d8bb92" d="M361 137q7-5 14 0l4 23h-27z" />
    <path fill="#698577" d="M77 171q-16-6-24-24 17 2 24 12-3-17 11-29 4 16-4 31 12-12 24-11-8 15-24 22z" />
    <path fill="#a17b64" d="M62 171h34l-5 22H67z" />
    <path fill="#e5cca5" d="M176 56h2v8h-2zm-3 3h8v2h-8zm25 17h2v6h-2zm-2 2h6v2h-6z" />
  </svg>;
}
