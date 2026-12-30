// Sticky nav: logo, links, language switch, light/dark switch, and a menu for small screens.
const { useState, useEffect } = React;

/* ── What the browser remembers ──────────────────────────────
   Two choices of the visitor: "ll-theme" (light or dark) and "ll-lang" (en or zh).
   The privacy and terms pages and the redirect in index.html read them too.

   Reading or writing can throw when the visitor blocks storage. The site then simply
   forgets the choice, which is no reason to stop working.
------------------------------------------------------------- */
function recall(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch (e) {}
}

/* ── Light and dark ──────────────────────────────────────── */

// assets/site.css changes its colours when <html> has data-theme="dark". Light is what
// it does without the attribute.
function applyTheme(isDark) {
  if (isDark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    if (recall("ll-theme") === "dark") { applyTheme(true); setDark(true); }
  }, []);

  function flip() {
    const next = !dark;
    setDark(next);
    applyTheme(next);
    remember("ll-theme", next ? "dark" : "light");
  }

  const label = window.LL_T.nav.theme;
  return (
    <button className="toggle" aria-label={label} aria-pressed={dark} onClick={flip} title={label} />
  );
}

/* ── Language ────────────────────────────────────────────────
   English lives at the site root, Simplified Chinese under zh/. An explicit choice is
   remembered, and the root page only auto-redirects visitors who have not chosen yet.
------------------------------------------------------------- */
const LANGS = [
  { code: "en", hreflang: "en", label: "EN", name: "English", flag: "gb.svg", path: "" },
  { code: "zh", hreflang: "zh-Hans", label: "中文", name: "简体中文", flag: "cn.svg", path: "zh/" },
];

function LangSwitch() {
  function choose(event, code, href) {
    remember("ll-lang", code);
    // Stay on the same section. Changed at the last moment, because the visitor may
    // have moved to another section since the link was drawn.
    event.currentTarget.href = href + location.hash;
  }

  return (
    <div className="lang-switch" role="group" aria-label="Language · 语言">
      {LANGS.map(lang => {
        // From the English page to itself the address would be empty; "./" says the same.
        const href = window.LL_ROOT + lang.path || "./";
        return (
          <a key={lang.code} href={href} hrefLang={lang.hreflang} lang={lang.hreflang} title={lang.name}
             aria-current={lang.code === window.LL_LANG ? "true" : undefined}
             onClick={event => choose(event, lang.code, href)}>
            <img src={`${window.LL_ROOT}assets/flags/${lang.flag}`} alt="" width="18" height="12" />
            <span className="lang-label">{lang.label}</span>
          </a>
        );
      })}
    </div>
  );
}

/* ── The bar and the menu ────────────────────────────────── */

// After this many pixels of scrolling the bar gets its background and becomes lower.
const SCROLLED_AFTER = 12;

// The links as a list under the bar, for screens too narrow to show them in a row.
// onChoose closes the menu again: the links lead to this same page, so nothing reloads.
function MobileMenu({ onChoose }) {
  const t = window.LL_T.nav;
  return (
    <div id="mobile-menu" className="mob-menu">
      <div className="container" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {t.links.map(link => (
          <a key={link.href} href={link.href} onClick={onChoose}>{link.label}</a>
        ))}
        {/* Shown only on phones, where the bar has no room for the switch. */}
        <div className="mob-theme">
          <span className="small">{t.theme}</span>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}

function Nav() {
  const t = window.LL_T.nav;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SCROLLED_AFTER);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // With no background the bar sits on the hero photo and its text has to be light. The
  // open menu needs a background as well.
  const overPhoto = !scrolled && !open;

  const navStyle = {
    position: "fixed", top: 0, left: 0, right: 0, zIndex: 50,
    transition: "background 220ms ease, border-color 220ms ease, padding 220ms ease",
    background: overPhoto ? "transparent" : "color-mix(in oklab, var(--paper) 92%, transparent)",
    backdropFilter: scrolled ? "blur(12px)" : "none",
    WebkitBackdropFilter: scrolled ? "blur(12px)" : "none",
    borderBottom: `1px solid ${scrolled ? "var(--rule)" : "transparent"}`,
    padding: scrolled ? "12px 0" : "20px 0",
  };

  return (
    <nav style={navStyle} aria-label="Main" className={overPhoto ? "over-photo" : ""}>
      <a className="skip-link" href="#main">{t.skip}</a>
      <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <a href="#hero" className="brand">
          <img src={`${window.LL_ROOT}assets/liberland-limited-logo.png`} alt="" />
          <div style={{ lineHeight: 1 }}>
            <div className="name">Liberland Limited</div>
            <div className="label">{t.sub}</div>
          </div>
        </a>

        <div className="nav-links" style={{ display: "flex", alignItems: "center", gap: 26 }}>
          {t.links.map(link => (
            <a key={link.href} href={link.href} className="nav-link">{link.label}</a>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <LangSwitch />
          <span className="nav-theme"><ThemeToggle /></span>
          <a href="#membership" className="btn btn--solid btn--sm nav-cta">{t.cta}</a>
          <button className="mob-toggle" aria-label={t.menu} aria-expanded={open} aria-controls="mobile-menu"
                  onClick={() => setOpen(!open)}>
            <span aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && <MobileMenu onChoose={() => setOpen(false)} />}

      <style>{`
        .nav-link { font-size: 14px; color: var(--ink-soft); transition: color 160ms; white-space: nowrap; }
        .nav-link:hover { color: var(--ink); }
        .mob-toggle { display: none; width: 36px; height: 36px; border-radius: 4px; border: 1px solid var(--rule-strong); flex: none; }
        .mob-toggle span { display: block; width: 16px; height: 1px; background: var(--ink); margin: auto; box-shadow: 0 5px 0 var(--ink), 0 -5px 0 var(--ink); }
        .mob-menu { border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); padding: 12px 0; background: var(--paper); margin-top: 12px; }
        .mob-menu a { padding: 12px 0; border-bottom: 1px solid var(--rule); }
        /* Light text while the nav sits on the hero photo */
        nav.over-photo .brand .name, nav.over-photo .nav-link { color: #f6f1e8; }
        nav.over-photo .nav-link:hover { color: #fff; }
        nav.over-photo .brand .label { color: rgba(246,241,232,0.75); }
        nav.over-photo .nav-cta { background: #f6f1e8; border-color: #f6f1e8; color: #14181a; }
        nav.over-photo .toggle { border-color: rgba(246,241,232,0.55); }
        nav.over-photo .toggle::after { background: #f6f1e8; }
        nav.over-photo .lang-switch { border-color: rgba(246,241,232,0.5); }
        nav.over-photo .lang-switch a { color: rgba(246,241,232,0.8); }
        nav.over-photo .lang-switch a[aria-current="true"] { background: #f6f1e8; color: #14181a; }
        nav.over-photo .mob-toggle { border-color: rgba(246,241,232,0.55); }
        nav.over-photo .mob-toggle span { background: #f6f1e8; box-shadow: 0 5px 0 #f6f1e8, 0 -5px 0 #f6f1e8; }
        nav.over-photo .brand img { background: #f6f1e8; border-radius: 50%; padding: 2px; }
        .nav-theme { display: inline-flex; }
        .mob-theme { display: none; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 0 4px; }
        @media (max-width: 1080px) {
          .nav-links { display: none !important; }
          .mob-toggle { display: inline-flex; align-items: center; justify-content: center; }
        }
        @media (max-width: 640px) {
          .nav-cta, .nav-theme { display: none !important; }
          .mob-theme { display: flex; }
          nav .brand .label { letter-spacing: 0.08em; }
        }
      `}</style>
    </nav>
  );
}

window.LL_Nav = Nav;
