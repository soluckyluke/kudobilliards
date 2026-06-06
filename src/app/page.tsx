export default function HomePage() {
  return (
    <>
      <style>{`
        /* ── Smooth scroll ── */
        html { scroll-behavior: smooth; }

        /* ── NAV ── */
        .lp-nav {
          position: fixed;
          top: 0; left: 0; right: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem 2rem;
          background: rgba(11, 17, 32, 0.88);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .lp-nav-logo {
          font-size: 1.2rem;
          font-weight: 800;
          background: linear-gradient(135deg, #60a5fa, #34d399);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          letter-spacing: -0.02em;
        }
        .lp-nav-links {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .lp-nav-link {
          color: var(--text-secondary);
          font-size: 0.9rem;
          font-weight: 500;
          transition: color 0.2s;
          white-space: nowrap;
        }
        .lp-nav-link:hover { color: var(--text-primary); }
        .lp-nav-cta {
          background: var(--accent-color);
          color: #fff;
          -webkit-text-fill-color: #fff;
          padding: 0.5rem 1.2rem;
          border-radius: 8px;
          font-size: 0.9rem;
          font-weight: 600;
          transition: all 0.2s;
        }
        .lp-nav-cta:hover {
          background: var(--accent-hover);
          box-shadow: 0 0 20px var(--accent-glow);
          color: #fff;
          -webkit-text-fill-color: #fff;
        }
        @media (max-width: 640px) {
          .lp-nav { padding: 0.85rem 1.25rem; }
          .lp-nav-links { gap: 0.5rem; }
          .lp-nav-link:not(.lp-nav-cta) { display: none; }
        }

        /* ── HERO ── */
        .lp-hero {
          position: relative;
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 7rem 1.5rem 6rem;
          overflow: hidden;
        }
        .lp-hero-bg {
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse 80% 50% at 50% -10%, rgba(14,165,233,0.18) 0%, transparent 60%),
            radial-gradient(ellipse 60% 40% at 80% 80%, rgba(16,185,129,0.12) 0%, transparent 50%),
            radial-gradient(ellipse 50% 40% at 20% 70%, rgba(99,102,241,0.1) 0%, transparent 50%);
          pointer-events: none;
        }
        .lp-hero-grid {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
          background-size: 60px 60px;
          pointer-events: none;
          mask-image: radial-gradient(ellipse 80% 80% at 50% 50%, black 0%, transparent 100%);
          -webkit-mask-image: radial-gradient(ellipse 80% 80% at 50% 50%, black 0%, transparent 100%);
        }
        /* Floating billiard balls */
        .lp-balls {
          position: absolute;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .lp-ball {
          position: absolute;
          border-radius: 50%;
          opacity: 0.18;
          filter: blur(1px);
          animation: ballFloat linear infinite;
        }
        .lp-ball-1 { width:60px;height:60px;background:radial-gradient(circle at 35% 35%,#60a5fa,#1e40af);top:15%;left:8%;animation-duration:18s;animation-delay:0s; }
        .lp-ball-2 { width:45px;height:45px;background:radial-gradient(circle at 35% 35%,#34d399,#065f46);top:60%;left:5%;animation-duration:22s;animation-delay:-5s; }
        .lp-ball-3 { width:80px;height:80px;background:radial-gradient(circle at 35% 35%,#f59e0b,#92400e);top:20%;right:6%;animation-duration:25s;animation-delay:-10s; }
        .lp-ball-4 { width:35px;height:35px;background:radial-gradient(circle at 35% 35%,#a78bfa,#4c1d95);top:70%;right:8%;animation-duration:20s;animation-delay:-8s; }
        .lp-ball-5 { width:55px;height:55px;background:radial-gradient(circle at 35% 35%,#ef4444,#7f1d1d);top:45%;left:50%;animation-duration:30s;animation-delay:-15s; }
        @keyframes ballFloat {
          0%   { transform: translate(0, 0) rotate(0deg); }
          25%  { transform: translate(30px, -40px) rotate(90deg); }
          50%  { transform: translate(-20px, -80px) rotate(180deg); }
          75%  { transform: translate(40px, -40px) rotate(270deg); }
          100% { transform: translate(0, 0) rotate(360deg); }
        }

        /* Fix: custom dot-pulse keyframe (pulseLive uses text-shadow — no effect on background-color) */
        @keyframes dotPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.4; transform: scale(0.75); }
        }
        @keyframes heroBounce {
          0%, 100% { transform: translateX(-50%) translateY(0); }
          50%       { transform: translateX(-50%) translateY(7px); }
        }

        .lp-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(14,165,233,0.12);
          border: 1px solid rgba(14,165,233,0.3);
          color: var(--accent-color);
          padding: 0.35rem 1rem;
          border-radius: 9999px;
          font-size: 0.78rem;
          font-weight: 600;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          margin-bottom: 1.5rem;
          position: relative;
          max-width: 92vw;
          white-space: normal;
          text-align: center;
        }
        .lp-hero-badge::before {
          content: '';
          flex-shrink: 0;
          display: inline-block;
          width: 6px; height: 6px;
          min-width: 6px;
          background: var(--accent-color);
          border-radius: 50%;
          animation: dotPulse 1.5s infinite ease-in-out;
        }
        .lp-hero-title {
          font-size: clamp(2rem, 6vw, 4rem);
          font-weight: 900;
          line-height: 1.1;
          letter-spacing: -0.03em;
          margin-bottom: 1rem;
          position: relative;
        }
        .lp-hero-title-main {
          background: linear-gradient(135deg, #f8fafc 0%, #94a3b8 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .lp-hero-title-accent {
          background: linear-gradient(135deg, #60a5fa 0%, #34d399 50%, #a78bfa 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          display: block;
        }
        .lp-hero-desc {
          color: var(--text-secondary);
          font-size: clamp(0.95rem, 2.5vw, 1.15rem);
          max-width: 560px;
          margin: 0 auto 2.5rem;
          line-height: 1.75;
          position: relative;
        }
        .lp-hero-cta {
          display: flex;
          gap: 0.875rem;
          justify-content: center;
          flex-wrap: wrap;
          position: relative;
        }
        .lp-btn-hero-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.875rem 1.75rem;
          background: var(--accent-color);
          color: #fff;
          -webkit-text-fill-color: #fff;
          border-radius: 10px;
          font-weight: 700;
          font-size: 1rem;
          transition: all 0.2s;
          box-shadow: 0 0 30px rgba(14,165,233,0.3);
          white-space: nowrap;
        }
        .lp-btn-hero-primary:hover {
          background: var(--accent-hover);
          box-shadow: 0 0 40px rgba(14,165,233,0.5);
          transform: translateY(-2px);
          color: #fff;
          -webkit-text-fill-color: #fff;
        }
        .lp-btn-hero-secondary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.875rem 1.75rem;
          background: rgba(255,255,255,0.06);
          color: var(--text-primary);
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 10px;
          font-weight: 600;
          font-size: 1rem;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .lp-btn-hero-secondary:hover {
          background: rgba(255,255,255,0.1);
          border-color: rgba(255,255,255,0.28);
          transform: translateY(-2px);
        }
        /* Scroll hint — positioned outside flow to avoid overlap */
        .lp-hero-scroll {
          position: absolute;
          bottom: 1.75rem;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.35rem;
          color: var(--text-muted);
          font-size: 0.72rem;
          animation: heroBounce 2s infinite ease-in-out;
          pointer-events: none;
        }
        @media (max-height: 650px) { .lp-hero-scroll { display: none; } }
        @media (max-width: 400px) {
          .lp-btn-hero-primary, .lp-btn-hero-secondary {
            padding: 0.8rem 1.25rem;
            font-size: 0.92rem;
          }
        }

        /* ── STATS BAR ── */
        .lp-stats {
          background: rgba(30,41,59,0.6);
          border-top: 1px solid rgba(255,255,255,0.06);
          border-bottom: 1px solid rgba(255,255,255,0.06);
          padding: 2.5rem 1.5rem;
        }
        .lp-stats-inner {
          max-width: 900px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1rem;
          text-align: center;
        }
        .lp-stat-num {
          font-size: clamp(1.6rem, 4vw, 2.5rem);
          font-weight: 900;
          background: linear-gradient(135deg, #60a5fa, #34d399);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          letter-spacing: -0.02em;
        }
        .lp-stat-label {
          color: var(--text-secondary);
          font-size: 0.82rem;
          margin-top: 0.25rem;
          line-height: 1.4;
        }
        @media (max-width: 640px) {
          .lp-stats-inner { grid-template-columns: repeat(2, 1fr); gap: 1.5rem 1rem; }
        }

        /* ── SECTIONS COMMON ── */
        .lp-section {
          padding: 5rem 1.5rem;
          max-width: 1100px;
          margin: 0 auto;
        }
        .lp-section-label {
          display: inline-block;
          color: var(--accent-color);
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          margin-bottom: 0.75rem;
        }
        .lp-section-title {
          font-size: clamp(1.6rem, 4vw, 2.5rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1.2;
          margin-bottom: 0.75rem;
          background: linear-gradient(135deg, #f8fafc, #94a3b8);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .lp-section-sub {
          color: var(--text-secondary);
          font-size: 1rem;
          max-width: 520px;
          line-height: 1.75;
          margin-bottom: 3rem;
        }

        /* ── PRODUCT GRID ── */
        .lp-products-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.25rem;
        }
        @media (max-width: 900px) { .lp-products-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 560px) { .lp-products-grid { grid-template-columns: 1fr; } }
        .lp-product-card {
          background: var(--glass-bg);
          border: 1px solid var(--glass-border);
          border-radius: 16px;
          padding: 1.75rem;
          transition: all 0.25s ease;
          cursor: default;
          position: relative;
          overflow: hidden;
        }
        .lp-product-card::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(14,165,233,0.05) 0%, transparent 60%);
          opacity: 0;
          transition: opacity 0.25s;
          pointer-events: none;
        }
        .lp-product-card:hover {
          border-color: rgba(14,165,233,0.4);
          box-shadow: 0 0 30px rgba(14,165,233,0.12), 0 8px 32px rgba(0,0,0,0.4);
          transform: translateY(-4px);
        }
        .lp-product-card:hover::before { opacity: 1; }
        .lp-product-icon {
          font-size: 2rem;
          margin-bottom: 0.875rem;
          display: block;
          line-height: 1;
        }
        .lp-product-badge {
          display: inline-block;
          padding: 0.15rem 0.65rem;
          border-radius: 9999px;
          font-size: 0.68rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-bottom: 0.75rem;
        }
        .lp-badge-live {
          background: rgba(16,185,129,0.15);
          color: var(--success-color);
          border: 1px solid rgba(16,185,129,0.3);
        }
        .lp-badge-vip {
          background: rgba(245,158,11,0.15);
          color: var(--warning-color);
          border: 1px solid rgba(245,158,11,0.3);
        }
        .lp-badge-free {
          background: rgba(14,165,233,0.1);
          color: var(--accent-color);
          border: 1px solid rgba(14,165,233,0.25);
        }
        .lp-product-name {
          font-size: 1rem;
          font-weight: 700;
          color: var(--text-primary);
          margin-bottom: 0.5rem;
        }
        .lp-product-desc {
          color: var(--text-secondary);
          font-size: 0.875rem;
          line-height: 1.65;
        }

        /* ── WHY SECTION ── */
        .lp-why-section {
          background: rgba(30,41,59,0.35);
          border-top: 1px solid rgba(255,255,255,0.05);
          border-bottom: 1px solid rgba(255,255,255,0.05);
          padding: 5rem 1.5rem;
        }
        .lp-why-inner {
          max-width: 1100px;
          margin: 0 auto;
        }
        .lp-why-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.5rem;
        }
        @media (max-width: 900px) { .lp-why-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 640px) { .lp-why-grid { grid-template-columns: 1fr; } }
        .lp-why-card {
          background: rgba(30,41,59,0.6);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 16px;
          padding: 2rem 1.75rem;
          text-align: center;
          transition: border-color 0.2s;
        }
        .lp-why-card:hover { border-color: rgba(255,255,255,0.14); }
        .lp-why-icon {
          font-size: 2.25rem;
          display: block;
          margin-bottom: 1rem;
          line-height: 1;
        }
        .lp-why-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text-primary);
          margin-bottom: 0.6rem;
        }
        .lp-why-desc {
          color: var(--text-secondary);
          font-size: 0.875rem;
          line-height: 1.75;
        }

        /* ── PRICING ── */
        .lp-pricing-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1.5rem;
          max-width: 680px;
          margin: 0 auto;
        }
        @media (max-width: 560px) { .lp-pricing-grid { grid-template-columns: 1fr; max-width: 400px; } }
        .lp-pricing-card {
          background: var(--glass-bg);
          border: 1px solid var(--glass-border);
          border-radius: 20px;
          padding: 2rem 1.75rem;
          position: relative;
        }
        .lp-pricing-card-vip {
          border-color: rgba(245,158,11,0.4);
          background: linear-gradient(160deg, rgba(30,41,59,1) 0%, rgba(35,25,10,0.95) 100%);
          box-shadow: 0 0 40px rgba(245,158,11,0.1);
        }
        .lp-pricing-popular {
          position: absolute;
          top: -14px;
          left: 50%;
          transform: translateX(-50%);
          background: linear-gradient(135deg, #f59e0b, #ef4444);
          color: #fff;
          padding: 0.3rem 1.1rem;
          border-radius: 9999px;
          font-size: 0.68rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .lp-pricing-name {
          font-size: 0.82rem;
          font-weight: 700;
          color: var(--text-secondary);
          margin-bottom: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.07em;
        }
        .lp-pricing-price {
          font-size: 2rem;
          font-weight: 900;
          color: var(--text-primary);
          letter-spacing: -0.03em;
          margin-bottom: 0.25rem;
          line-height: 1.1;
        }
        .lp-pricing-price > span {
          font-size: 0.9rem;
          font-weight: 500;
          color: var(--text-secondary);
          -webkit-text-fill-color: var(--text-secondary);
        }
        .lp-pricing-price-vip {
          background: linear-gradient(135deg, #f59e0b, #f97316);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        /* Override for the span inside vip price — must restore color */
        .lp-pricing-price-vip > span {
          -webkit-text-fill-color: var(--text-secondary) !important;
          background: none;
        }
        .lp-pricing-period {
          color: var(--text-muted);
          font-size: 0.8rem;
          margin-bottom: 1.75rem;
          line-height: 1.4;
        }
        .lp-pricing-features {
          list-style: none;
          margin-bottom: 2rem;
        }
        .lp-pricing-features li {
          display: flex;
          align-items: flex-start;
          gap: 0.6rem;
          color: var(--text-secondary);
          font-size: 0.875rem;
          padding: 0.45rem 0;
          border-bottom: 1px solid rgba(255,255,255,0.04);
          line-height: 1.4;
        }
        .lp-pricing-features li:last-child { border-bottom: none; }
        .lp-pricing-features li::before {
          content: '✓';
          color: var(--success-color);
          font-weight: 700;
          flex-shrink: 0;
          margin-top: 0.05rem;
        }
        .lp-pricing-features .lp-feat-no { color: var(--text-muted); }
        .lp-pricing-features .lp-feat-no::before { content: '✗'; color: var(--text-muted); }
        .lp-pricing-btn-free {
          display: block;
          width: 100%;
          padding: 0.875rem;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 10px;
          color: var(--text-primary);
          font-weight: 700;
          font-size: 0.95rem;
          text-align: center;
          transition: all 0.2s;
        }
        .lp-pricing-btn-free:hover { background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.2); }
        .lp-pricing-btn-vip {
          display: block;
          width: 100%;
          padding: 0.875rem;
          background: linear-gradient(135deg, #f59e0b, #ef4444);
          border-radius: 10px;
          color: #fff;
          -webkit-text-fill-color: #fff;
          font-weight: 700;
          font-size: 0.95rem;
          text-align: center;
          transition: all 0.2s;
          box-shadow: 0 0 20px rgba(245,158,11,0.25);
        }
        .lp-pricing-btn-vip:hover {
          box-shadow: 0 0 32px rgba(245,158,11,0.45);
          transform: translateY(-2px);
          color: #fff;
          -webkit-text-fill-color: #fff;
        }

        /* ── CTA FINAL ── */
        .lp-cta-final {
          padding: 5rem 1.5rem 4rem;
          text-align: center;
          position: relative;
          overflow: hidden;
        }
        .lp-cta-final-bg {
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse 70% 80% at 50% 50%, rgba(14,165,233,0.08) 0%, transparent 70%);
          pointer-events: none;
        }
        .lp-cta-title {
          font-size: clamp(1.6rem, 4vw, 2.5rem);
          font-weight: 900;
          background: linear-gradient(135deg, #60a5fa, #34d399);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          margin-bottom: 1rem;
          letter-spacing: -0.02em;
          position: relative;
          line-height: 1.2;
        }
        .lp-cta-sub {
          color: var(--text-secondary);
          font-size: 1rem;
          margin-bottom: 2.5rem;
          position: relative;
          line-height: 1.7;
        }
        .lp-cta-actions {
          display: flex;
          justify-content: center;
          gap: 0.875rem;
          flex-wrap: wrap;
          position: relative;
          margin-bottom: 2.5rem;
        }
        .lp-cta-contact {
          color: var(--text-muted);
          font-size: 0.82rem;
          position: relative;
          line-height: 1.6;
        }

        /* ── FOOTER ── */
        .lp-footer {
          border-top: 1px solid rgba(255,255,255,0.06);
          padding: 2rem 2rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }
        .lp-footer-logo {
          font-size: 1.05rem;
          font-weight: 800;
          background: linear-gradient(135deg, #60a5fa, #34d399);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .lp-footer-links {
          display: flex;
          gap: 1.5rem;
          flex-wrap: wrap;
        }
        .lp-footer-link {
          color: var(--text-muted);
          font-size: 0.85rem;
          transition: color 0.2s;
        }
        .lp-footer-link:hover { color: var(--text-secondary); }
        .lp-footer-copy {
          color: var(--text-muted);
          font-size: 0.8rem;
        }
        @media (max-width: 640px) {
          .lp-footer {
            flex-direction: column;
            align-items: center;
            text-align: center;
            padding: 2rem 1.5rem;
            gap: 1.25rem;
          }
          .lp-footer-links { justify-content: center; gap: 1rem; }
          .lp-footer-copy { font-size: 0.75rem; }
        }
      `}</style>

      {/* ── NAV ── */}
      <nav className="lp-nav">
        <span className="lp-nav-logo">🎱 KudoBilliards</span>
        <div className="lp-nav-links">
          <a href="#products" className="lp-nav-link">Tính năng</a>
          <a href="#pricing" className="lp-nav-link">Bảng giá</a>
          <a href="/login" className="lp-nav-link lp-nav-cta">Đăng nhập</a>
        </div>
      </nav>

      {/* ══════════════════════════════════════════
          SECTION 1 — HERO
      ══════════════════════════════════════════ */}
      <section className="lp-hero">
        <div className="lp-hero-bg" />
        <div className="lp-hero-grid" />
        <div className="lp-balls">
          <div className="lp-ball lp-ball-1" />
          <div className="lp-ball lp-ball-2" />
          <div className="lp-ball lp-ball-3" />
          <div className="lp-ball lp-ball-4" />
          <div className="lp-ball lp-ball-5" />
        </div>

        <div className="lp-hero-badge">
          Nền tảng quản lý Billiards số 1 Việt Nam
        </div>

        <h1 className="lp-hero-title">
          <span className="lp-hero-title-main">Quản lý giải đấu Billiards</span>
          <span className="lp-hero-title-accent">chuyên nghiệp</span>
        </h1>

        <p className="lp-hero-desc">
          Tự động hóa toàn bộ quy trình tổ chức giải — từ bốc thăm, xếp cặp Double Elimination,
          quản lý bàn đến TV Board phát sóng trực tiếp. Miễn phí mãi mãi cho CLB vừa và nhỏ.
        </p>

        <div className="lp-hero-cta">
          <a href="/login" className="lp-btn-hero-primary">
            🚀 Dùng thử miễn phí
          </a>
          <a href="/tournament/demo/view" className="lp-btn-hero-secondary">
            👁 Xem demo trực tiếp
          </a>
        </div>

        <div className="lp-hero-scroll">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12l7 7 7-7"/>
          </svg>
          <span>Cuộn để khám phá</span>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION 2 — STATS BAR
      ══════════════════════════════════════════ */}
      <div className="lp-stats">
        <div className="lp-stats-inner">
          <div>
            <div className="lp-stat-num">50+</div>
            <div className="lp-stat-label">Câu lạc bộ tin dùng</div>
          </div>
          <div>
            <div className="lp-stat-num">500+</div>
            <div className="lp-stat-label">Giải đấu đã tổ chức</div>
          </div>
          <div>
            <div className="lp-stat-num">10.000+</div>
            <div className="lp-stat-label">Cơ thủ trên nền tảng</div>
          </div>
          <div>
            <div className="lp-stat-num">99.9%</div>
            <div className="lp-stat-label">Uptime hệ thống</div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════
          SECTION 3 — PRODUCT GRID
      ══════════════════════════════════════════ */}
      <section id="products" className="lp-section">
        <div className="lp-section-label">Tính năng</div>
        <h2 className="lp-section-title">Mọi thứ bạn cần để<br/>tổ chức giải đấu</h2>
        <p className="lp-section-sub">
          Từ bốc thăm đến trao cúp — KudoBilliards xử lý toàn bộ, bạn chỉ cần tập trung vào giải đấu.
        </p>

        <div className="lp-products-grid">
          <div className="lp-product-card">
            <span className="lp-product-icon">🏆</span>
            <span className="lp-product-badge lp-badge-live">Hoạt động</span>
            <div className="lp-product-name">Bracket tự động</div>
            <div className="lp-product-desc">
              Double Elimination chuẩn xác với Serpentine Seeding, Criss-Cross LB và
              tự động xử lý BYE. Hỗ trợ mọi số lượng cơ thủ từ 3 đến 128+.
            </div>
          </div>

          <div className="lp-product-card">
            <span className="lp-product-icon">🎱</span>
            <span className="lp-product-badge lp-badge-live">Hoạt động</span>
            <div className="lp-product-name">Quản lý bàn real-time</div>
            <div className="lp-product-desc">
              Tự động phân bổ bàn chơi, theo dõi trạng thái đang dùng / trống và
              giải phóng bàn khi trận kết thúc. Không cần làm thủ công.
            </div>
          </div>

          <div className="lp-product-card">
            <span className="lp-product-icon">📺</span>
            <span className="lp-product-badge lp-badge-vip">VIP Pro</span>
            <div className="lp-product-name">TV Board chiếu màn lớn</div>
            <div className="lp-product-desc">
              Giao diện broadcast dark mode, font chữ cực lớn, cập nhật realtime.
              Chiếu lên tivi tại quán, khán giả theo dõi như truyền hình trực tiếp.
            </div>
          </div>

          <div className="lp-product-card">
            <span className="lp-product-icon">🃏</span>
            <span className="lp-product-badge lp-badge-live">Hoạt động</span>
            <div className="lp-product-name">Wild Card</div>
            <div className="lp-product-desc">
              Chèn cơ thủ bổ sung vào giải đang chạy qua các suất Wild Card trên
              Nhánh Thua. Linh hoạt cho mọi tình huống phát sinh ngoài kế hoạch.
            </div>
          </div>

          <div className="lp-product-card">
            <span className="lp-product-icon">📊</span>
            <span className="lp-product-badge lp-badge-live">Hoạt động</span>
            <div className="lp-product-name">Elo Rating System</div>
            <div className="lp-product-desc">
              Tự động tính điểm Elo sau mỗi trận, xây dựng hồ sơ cơ thủ cá nhân
              với lịch sử thắng/thua và thứ hạng tích lũy theo thời gian.
            </div>
          </div>

          <div className="lp-product-card">
            <span className="lp-product-icon">🏟️</span>
            <span className="lp-product-badge lp-badge-free">Miễn phí</span>
            <div className="lp-product-name">Club Profile URL</div>
            <div className="lp-product-desc">
              Mỗi CLB có trang giới thiệu công khai riêng tại{' '}
              <code style={{fontSize:'0.78rem', color:'var(--accent-color)', background:'rgba(14,165,233,0.08)', padding:'0.1em 0.4em', borderRadius:'4px'}}>
                /c/ten-clb
              </code>.
              Chia sẻ link, thu hút cơ thủ mới đăng ký giải.
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION 4 — WHY KUDO
      ══════════════════════════════════════════ */}
      <section className="lp-why-section">
        <div className="lp-why-inner">
          <div className="lp-section-label">Tại sao chọn KudoBilliards?</div>
          <h2 className="lp-section-title">Làm bởi người Việt,<br/>cho người Việt</h2>

          <div className="lp-why-grid">
            <div className="lp-why-card">
              <span className="lp-why-icon">⚡</span>
              <div className="lp-why-title">Bắt đầu trong 5 phút</div>
              <div className="lp-why-desc">
                Không cần cài đặt phần mềm, không cần phần cứng chuyên dụng.
                Mở trình duyệt, tạo tài khoản, bắt đầu tạo giải ngay lập tức.
              </div>
            </div>

            <div className="lp-why-card">
              <span className="lp-why-icon">💰</span>
              <div className="lp-why-title">Giá phù hợp CLB nhỏ</div>
              <div className="lp-why-desc">
                Gói Free mãi mãi cho 3 giải đầu. VIP Pro chỉ 299.000đ/tháng —
                rẻ hơn một ngày thuê bàn, vận hành được cả mùa giải.
              </div>
            </div>

            <div className="lp-why-card">
              <span className="lp-why-icon">🇻🇳</span>
              <div className="lp-why-title">Giao diện tiếng Việt</div>
              <div className="lp-why-desc">
                100% tiếng Việt, hỗ trợ thanh toán VietQR, thông báo qua Telegram.
                Hỗ trợ kỹ thuật trực tiếp từ đội ngũ người Việt.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION 5 — PRICING
      ══════════════════════════════════════════ */}
      <section id="pricing" className="lp-section">
        <div style={{ textAlign: 'center' }}>
          <div className="lp-section-label">Bảng giá</div>
          <h2 className="lp-section-title">Minh bạch, không ẩn phí</h2>
          <p className="lp-section-sub" style={{ maxWidth: '100%', margin: '0 auto 3rem' }}>
            Bắt đầu miễn phí, nâng cấp khi cần. Không cam kết dài hạn, hủy bất cứ lúc nào.
          </p>
        </div>

        <div className="lp-pricing-grid">
          {/* Free */}
          <div className="lp-pricing-card">
            <div className="lp-pricing-name">Gói Miễn Phí</div>
            <div className="lp-pricing-price">
              0 <span>đ</span>
            </div>
            <div className="lp-pricing-period">Vĩnh viễn miễn phí</div>
            <ul className="lp-pricing-features">
              <li>Tối đa 3 giải đấu</li>
              <li>Bracket tự động đầy đủ</li>
              <li>Quản lý bàn &amp; cơ thủ</li>
              <li>Club Profile URL</li>
              <li>Elo Rating System</li>
              <li className="lp-feat-no">TV Board màn lớn</li>
              <li className="lp-feat-no">Giải đấu không giới hạn</li>
            </ul>
            <a href="/login" className="lp-pricing-btn-free">Bắt đầu miễn phí</a>
          </div>

          {/* VIP Pro */}
          <div className="lp-pricing-card lp-pricing-card-vip">
            <div className="lp-pricing-popular">PHỔ BIẾN NHẤT</div>
            <div className="lp-pricing-name" style={{ color: '#f59e0b' }}>VIP Pro</div>
            <div className="lp-pricing-price lp-pricing-price-vip">
              299.000 <span>đ</span>
            </div>
            <div className="lp-pricing-period">mỗi tháng · hủy bất cứ lúc nào</div>
            <ul className="lp-pricing-features">
              <li>Giải đấu <strong>không giới hạn</strong></li>
              <li>Tất cả tính năng gói Free</li>
              <li>TV Board màn chiếu lớn</li>
              <li>Wild Card nâng cao</li>
              <li>Ưu tiên hỗ trợ kỹ thuật</li>
              <li>Truy cập module mới sớm nhất</li>
              <li>Thanh toán qua VietQR</li>
            </ul>
            <a href="/login" className="lp-pricing-btn-vip">Nâng cấp VIP ngay</a>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION 6 — CTA FINAL + FOOTER
      ══════════════════════════════════════════ */}
      <section className="lp-cta-final">
        <div className="lp-cta-final-bg" />
        <h2 className="lp-cta-title">
          Sẵn sàng tổ chức giải<br/>chuyên nghiệp hơn?
        </h2>
        <p className="lp-cta-sub">
          Tham gia cùng 50+ câu lạc bộ đang dùng KudoBilliards. Bắt đầu miễn phí hôm nay.
        </p>
        <div className="lp-cta-actions">
          <a href="/login" className="lp-btn-hero-primary">
            🚀 Tạo tài khoản miễn phí
          </a>
          <a href="/tournament/demo/view" className="lp-btn-hero-secondary">
            👁 Xem demo
          </a>
        </div>
        <div className="lp-cta-contact">
          Liên hệ hỗ trợ:{' '}
          <span style={{ color: 'var(--accent-color)' }}>Telegram @KudoBilliards</span>
          {' '}·{' '}
          <span>Hỗ trợ tiếng Việt 7/7</span>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-footer-logo">🎱 KudoBilliards</div>
        <div className="lp-footer-links">
          <a href="#products" className="lp-footer-link">Tính năng</a>
          <a href="#pricing" className="lp-footer-link">Bảng giá</a>
          <a href="/login" className="lp-footer-link">Đăng nhập</a>
          <a href="/tournament/demo/view" className="lp-footer-link">Demo</a>
        </div>
        <div className="lp-footer-copy">© 2026 KudoBilliards · Phần mềm quản lý giải đấu Billiards</div>
      </footer>
    </>
  );
}
