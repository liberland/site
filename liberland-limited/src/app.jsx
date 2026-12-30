// Puts the page together: order of the sections, links to a section, fading in on scroll.
// Loaded last, because it uses everything the other files prepare.
const { useEffect: useEffectApp } = React; // nav.jsx already uses the plain name

/* ── Links to a section ──────────────────────────────────────
   The page is rendered by script, so the browser cannot jump to /#contact on its own:
   when it tries, the section does not exist yet.
------------------------------------------------------------- */

// Anchors from earlier versions of the page that should still land somewhere sensible.
const ANCHOR_ALIASES = { residences: "visit", gatherings: "events", correspondence: "contact" };

function scrollToHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const section = document.getElementById(ANCHOR_ALIASES[id] || id);
  if (section) section.scrollIntoView();
}

function useSectionLinks() {
  useEffectApp(() => {
    scrollToHash();
    // Once the page is drawn, the browser handles links to the current sections itself.
    // Only the old names are left for us.
    const onHashChange = () => {
      const id = location.hash.slice(1);
      if (ANCHOR_ALIASES[id]) scrollToHash();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
}

/* ── Fading in on scroll ─────────────────────────────────── */

function useRevealOnScroll() {
  useEffectApp(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        // Each element appears once; scrolling back does not hide it again.
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });

    document.querySelectorAll(".section, .card").forEach(element => {
      // Only animate what is still below the fold, so deep links never land on invisible content.
      if (element.getBoundingClientRect().top > window.innerHeight) {
        element.classList.add("reveal"); // hides it, see assets/site.css
        observer.observe(element);
      }
    });
    return () => observer.disconnect();
  }, []);
}

/* ── The page ────────────────────────────────────────────── */

// Decoration only, so it is hidden from screen readers. The words are there twice because
// the animation moves the strip by half its width: the second copy is then exactly where
// the first one started, and the loop has no visible seam.
function Marquee() {
  const words = window.LL_T.marquee.flatMap(phrase => [phrase, "★"]);
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {[...words, ...words].map((word, i) => (
          <span key={i} className={word === "★" ? "star" : ""}>{word}</span>
        ))}
      </div>
    </div>
  );
}

function App() {
  // In this order: the reveal looks at what is on the screen after the jump.
  useSectionLinks();
  useRevealOnScroll();

  return (
    <>
      <window.LL_Nav />
      <main id="main" tabIndex={-1}>
        <window.LL_Hero />
        <Marquee />
        <window.LL_About />
        <window.LL_Membership />
        <window.LL_Events />
        <window.LL_Visit />
        <window.LL_Company />
        <window.LL_Contact />
        <window.LL_Faq />
      </main>
      <window.LL_Footer />
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
