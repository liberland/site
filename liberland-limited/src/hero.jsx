// Hero — full-bleed aerial photo of the Danube with a slow drift, serif headline on top.
// The names of the hooks are changed because all src files share one global scope, where
// nav.jsx already uses the plain ones.
const { useEffect: useEffectHero, useRef: useRefHero } = React;

// The headline. Words rise in one after another; a phrase without spaces (Chinese) rises
// as one piece and is not followed by a space.
//   phrases  [{ text, em }, ...], em makes the phrase stand out

// Chinese characters and the punctuation used with them.
const CJK = /[\u3000-\u9fff\uff00-\uffef]/;

// When the first word starts to rise, and how long each next one waits, in milliseconds.
const FIRST_WORD_DELAY = 300;
const NEXT_WORD_DELAY = 80;

function HeroTitle({ phrases }) {
  const ref = useRefHero(null);
  useEffectHero(() => {
    const words = ref.current?.querySelectorAll(".word") || [];
    words.forEach((word, i) => { word.style.animationDelay = `${FIRST_WORD_DELAY + i * NEXT_WORD_DELAY}ms`; });
  }, []);

  return (
    <h1 ref={ref} className="display h1 hero" style={{ margin: "0 0 32px" }}>
      {phrases.map((phrase, i) => {
        const words = phrase.text.split(" ").map((word, j) => (
          <React.Fragment key={j}>
            <span className="word">{word}</span>{CJK.test(word) ? "" : " "}
          </React.Fragment>
        ));
        return phrase.em ? <em key={i}>{words}</em> : <React.Fragment key={i}>{words}</React.Fragment>;
      })}
    </h1>
  );
}

// The photo drifts slower than the page while the hero is on screen.
// Visitors who asked their system for less motion get a photo that stands still.

// How far the photo moves for each pixel scrolled.
const DRIFT = 0.28;

function useParallax(ref) {
  useEffectHero(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onScroll = () => {
      // Scroll events come faster than the screen is redrawn. Only the last one counts.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // The hero is out of sight by then, so there is nothing left to move.
        const y = Math.min(window.scrollY, window.innerHeight * 1.2);
        if (ref.current) ref.current.style.transform = `translate3d(0, ${y * DRIFT}px, 0)`;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
}

function Hero() {
  const t = window.LL_T.hero;
  const { PHOTOS } = window.LL_DATA;
  const bg = useRefHero(null);
  useParallax(bg);

  return (
    <section id="hero" className="hero--photo" data-screen-label="Hero">
      <div className="hero-bg" ref={bg}>
        <img src={window.LL_ROOT + PHOTOS.hero} alt={t.figure.alt} width="1500" height="890" fetchpriority="high" />
      </div>
      <div className="hero-shade" aria-hidden="true" />

      <div className="container hero-inner">
        <div className="hero-eyebrow">
          <span className="dot" />
          <span className="label">{t.eyebrow}</span>
          <span className="rule" />
          <span className="label eyebrow-right">{t.eyebrowRight}</span>
        </div>

        <HeroTitle phrases={t.title} />

        <p className="lede hero-lede">{t.lede}</p>

        <div className="hero-actions">
          <a href="#membership" className="btn btn--solid">
            {t.primary} <span className="arrow">→</span>
          </a>
          <a href="#visit" className="btn">{t.secondary}</a>
        </div>

        <div className="hero-foot">
          <div className="hero-meta">
            {t.meta.map(fact => (
              <div key={fact.label}>
                <div className="label">{fact.label}</div>
                <div className="v">{fact.value}</div>
              </div>
            ))}
          </div>
          <p className="hero-credit" aria-hidden="true">{t.figure.place}</p>
        </div>
      </div>
    </section>
  );
}

window.LL_Hero = Hero;
