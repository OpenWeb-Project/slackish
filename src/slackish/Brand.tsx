// Traced from the approved app icon, preserving both opposing conversation cuts.
const S_PATH = 'M37.76 33.67 L21.43 53.06 L10.20 73.47 L3.06 93.88 L3.06 97.96 L1.02 104.08 L1.02 110.20 L0.00 111.22 L0.00 132.65 L1.02 133.67 L1.02 139.80 L2.04 140.82 L2.04 145.92 L3.06 146.94 L4.08 154.08 L6.12 157.14 L8.16 165.31 L18.37 184.69 L33.67 203.06 L54.08 218.37 L66.33 224.49 L85.71 230.61 L98.98 231.63 L100.00 232.65 L153.06 232.65 L154.08 231.63 L282.65 231.63 L283.67 232.65 L287.76 232.65 L297.96 236.73 L304.08 240.82 L312.24 248.98 L319.39 263.27 L319.39 266.33 L320.41 267.35 L320.41 281.63 L319.39 282.65 L319.39 286.73 L315.31 295.92 L302.04 310.20 L292.86 315.31 L286.73 317.35 L281.63 317.35 L280.61 318.37 L78.57 318.37 L76.53 316.33 L77.55 315.31 L77.55 311.22 L79.59 306.12 L80.61 296.94 L82.65 291.84 L82.65 287.76 L84.69 282.65 L84.69 278.57 L85.71 277.55 L85.71 273.47 L87.76 266.33 L12.24 316.33 L6.12 322.45 L3.06 330.61 L4.08 342.86 L8.16 353.06 L15.31 363.27 L25.51 373.47 L35.71 380.61 L45.92 385.71 L58.16 389.80 L62.24 389.80 L68.37 391.84 L267.35 390.82 L268.37 389.80 L278.57 390.82 L279.59 389.80 L301.02 389.80 L302.04 388.78 L308.16 388.78 L309.18 387.76 L316.33 386.73 L330.61 380.61 L332.65 380.61 L334.69 378.57 L341.84 375.51 L356.12 365.31 L369.39 352.04 L376.53 342.86 L389.80 318.37 L395.92 298.98 L395.92 294.90 L397.96 288.78 L397.96 278.57 L398.98 277.55 L397.96 255.10 L396.94 254.08 L393.88 236.73 L388.78 225.51 L388.78 223.47 L381.63 210.20 L373.47 198.98 L359.18 184.69 L344.90 174.49 L328.57 166.33 L315.31 162.24 L304.08 161.22 L303.06 160.20 L119.39 160.20 L118.37 159.18 L114.29 159.18 L100.00 153.06 L86.73 140.82 L81.63 131.63 L79.59 124.49 L79.59 110.20 L83.67 98.98 L87.76 92.86 L96.94 83.67 L107.14 77.55 L117.35 74.49 L300.00 74.49 L301.02 73.47 L302.04 74.49 L310.20 74.49 L311.22 75.51 L306.12 105.10 L304.08 110.20 L302.04 125.51 L326.53 109.18 L329.59 106.12 L332.65 105.10 L341.84 97.96 L376.53 75.51 L379.59 72.45 L382.65 66.33 L382.65 60.20 L383.67 59.18 L382.65 58.16 L382.65 53.06 L376.53 38.78 L371.43 31.63 L359.18 19.39 L348.98 12.24 L334.69 5.10 L320.41 1.02 L316.33 1.02 L315.31 0.00 L111.22 0.00 L110.20 1.02 L104.08 1.02 L103.06 2.04 L93.88 3.06 L75.51 9.18 L56.12 19.39 Z';

export function BrandMark({ className = "", tile = false }: { className?: string; tile?: boolean }) {
  return (
    <svg className={`brand-mark ${tile ? "brand-mark-tile" : ""} ${className}`} viewBox={tile ? "0 0 512 512" : "0 0 400 400"} aria-hidden="true">
      {tile && <rect className="brand-tile" width="512" height="512" rx="112" />}
      <path d={S_PATH} transform={tile ? "translate(56 60)" : undefined} fill="currentColor" />
    </svg>
  );
}

export function BrandLogo({ className = "", onForest = false }: { className?: string; onForest?: boolean }) {
  return <img className={`brand-logo ${onForest ? "brand-logo-on-forest" : ""} ${className}`} src="/brand/slackish-logo.png" width="1642" height="425" alt="slackish by OpenWeb" />;
}

export function BrandPanel({ invited = false }: { invited?: boolean }) {
  return (
    <div className="onboard-art">
      <BrandMark className="brand-motif" />
      <BrandLogo onForest />
      <div className="onboard-art-text">
        <h1>Your team.<br />Your space.</h1>
        <p>Team chat, on your terms.</p>
        {invited && <span>Sign in or finish setting up your account to accept your workspace invitation.</span>}
      </div>
    </div>
  );
}
