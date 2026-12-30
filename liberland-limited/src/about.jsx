// What we do — four routes in, each labelled with who actually provides it.
// A card marked `external` in the texts is a service we do not run at all, so it also looks
// different from the others.
function About() {
  const t = window.LL_T.about;
  const { Link, SectionHead } = window.LL_UI;

  return (
    <section id="about" className="section" data-screen-label="About">
      <div className="container">
        <SectionHead label={t.label} title={t.title} paragraphs={[t.intro]} />

        <div className="grid-4">
          {t.cards.map(card => (
            <article key={card.title} className={"card offer" + (card.external ? " card--external" : "")}>
              <div className={"label " + (card.external ? "" : "label--teal")}>{card.label}</div>
              <h3 className="h3" style={{ margin: 0, fontSize: 26 }}>{card.title}</h3>
              <p className="body" style={{ margin: 0, fontSize: 15 }}>{card.text}</p>
              <Link href={card.href} className={"btn btn--sm " + (card.external ? "btn--ghost" : "")}>
                {card.button}
              </Link>
              <div className="provider small">{card.provider}</div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

window.LL_About = About;
