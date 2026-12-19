// Soldview homepage hero — drop into app/components/Hero.tsx (or anywhere)
// and render <Hero /> at the top of app/page.tsx.
// Styles live in Hero.module.css next to this file. No extra packages needed.
import Link from "next/link";
import styles from "./Hero.module.css";

// 12 wedges, 15° each, every 30°, on a 296-radius circle centered at (300,300)
const RAYS =
  "M300 300 L300 4 A296 296 0 0 1 376.6 14.1 Z M300 300 L448 43.7 A296 296 0 0 1 509.3 90.7 Z " +
  "M300 300 L556.3 152 A296 296 0 0 1 585.9 223.4 Z M300 300 L596 300 A296 296 0 0 1 585.9 376.6 Z " +
  "M300 300 L556.3 448 A296 296 0 0 1 509.3 509.3 Z M300 300 L448 556.3 A296 296 0 0 1 376.6 585.9 Z " +
  "M300 300 L300 596 A296 296 0 0 1 223.4 585.9 Z M300 300 L152 556.3 A296 296 0 0 1 90.7 509.3 Z " +
  "M300 300 L43.7 448 A296 296 0 0 1 14.1 376.6 Z M300 300 L4 300 A296 296 0 0 1 14.1 223.4 Z " +
  "M300 300 L43.7 152 A296 296 0 0 1 90.7 90.7 Z M300 300 L152 43.7 A296 296 0 0 1 223.4 14.1 Z";

export default function Hero() {
  return (
    <section className={styles.hero}>
      {/* film grain */}
      <svg className={styles.grain} aria-hidden="true">
        <filter id="sv-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={3} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#sv-grain)" />
      </svg>

      <div className={styles.inner}>
        <div className={styles.copy}>
          <p className={`${styles.eyebrow} ${styles.up1}`}>
            <span className={styles.rule} />
            Your real-estate signage network
          </p>
          <h1 className={`${styles.headline} ${styles.up2}`}>
            We post.
            <br />
            <em>You sell.</em>
          </h1>
          <p className={`${styles.lede} ${styles.up3}`}>
            Book sign installs, removals and riders in minutes. We match you with a trusted
            local installer and close every job with photo proof.
          </p>
          <div className={`${styles.ctas} ${styles.up3}`}>
            <Link href="/order" className={styles.primary}>
              Book an installation
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
            <Link href="/signup" className={styles.secondary}>
              Join as an installer
            </Link>
          </div>
        </div>

        <div className={styles.artWrap}>
          <div className={styles.art}>
            <svg viewBox="0 0 600 440" className={styles.scene} role="img"
              aria-label="A Soldview sign post in front of a rising sun">
              <defs>
                <clipPath id="sv-sky">
                  <rect x="0" y="0" width="600" height="430" />
                </clipPath>
              </defs>
              <g clipPath="url(#sv-sky)">
                <circle cx="300" cy="300" r="296" fill="#1D4634" />
                <g className={styles.rays}>
                  <path d={RAYS} fill="#2A5A44" />
                </g>
                <circle cx="300" cy="300" r="210" fill="none" stroke="#FAF7F0" strokeOpacity="0.12" />
                <circle cx="300" cy="300" r="150" fill="none" stroke="#FAF7F0" strokeOpacity="0.12" />
                <circle className={styles.glow} cx="450" cy="430" r="104" fill="none"
                  stroke="#E07A4F" strokeWidth="20" strokeOpacity="0.5" />
                <circle cx="450" cy="430" r="80" fill="#C2562F" />
                <circle cx="450" cy="430" r="54" fill="#D96B3F" />
                <circle cx="450" cy="430" r="26" fill="#F2A36F" />
              </g>
              <rect x="20" y="429" width="560" height="2" rx="1" fill="#1D4634" opacity="0.35" />
              <ellipse cx="77" cy="432" rx="34" ry="4" fill="#1D4634" opacity="0.18" />
            </svg>

            {/* sign post */}
            <div className={styles.post} />
            <div className={styles.arm} />
            <div className={`${styles.hook} ${styles.hookL}`} />
            <div className={`${styles.hook} ${styles.hookR}`} />

            {/* flipping panel: For Sale -> Sold */}
            <div className={styles.panelWrap}>
              <div className={styles.flip}>
                <div className={`${styles.face} ${styles.front}`}>
                  <span className={styles.faceLabel}>Listed by you</span>
                  <span className={styles.forSale}>For Sale</span>
                </div>
                <div className={`${styles.face} ${styles.back}`}>
                  <span className={styles.faceLabel}>Congratulations</span>
                  <span className={styles.sold}>Sold</span>
                </div>
              </div>
            </div>

            {/* proof badge */}
            <div className={styles.badge}>
              <div className={styles.check}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1D4634"
                  strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
              <div className={styles.badgeText}>
                <strong>Installed · photo verified</strong>
                <span>Winter Garden · 9:42 AM</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.steps}>
        <div className={styles.step}>
          <span className={styles.num}>01</span>
          <h3>Get matched</h3>
          <p>Your regular installers first, then the best fit near the address.</p>
        </div>
        <div className={styles.step}>
          <span className={styles.num}>02</span>
          <h3>Watch it move</h3>
          <p>Accepted, en route, arrived, done. Every status in real time.</p>
        </div>
        <div className={styles.step}>
          <span className={styles.num}>03</span>
          <h3>Photo proof, every time</h3>
          <p>Timestamped before-and-after photos close out every job.</p>
        </div>
      </div>
    </section>
  );
}
