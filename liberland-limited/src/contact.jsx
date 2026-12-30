// Two sections: Company (who we are, how to verify it) and Contact.
// The Hong Kong address is the registered office only, not a place to visit.

// A list of "name: value" rows. A list of plain texts, such as an address, is shown one
// text per line. Anything else is rich text (see ui.jsx).
function Facts({ rows }) {
  const { Rich } = window.LL_UI;
  return (
    <dl className="facts">
      {rows.map(([name, value]) => (
        <React.Fragment key={name}>
          <dt className="label">{name}</dt>
          <dd>
            {Array.isArray(value) && value.every(part => typeof part === "string")
              ? value.map((line, i) => <div key={i}>{line}</div>)
              : <Rich value={value} />}
          </dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

function Company() {
  const t = window.LL_T.company;
  const { Link, Rich, SectionHead } = window.LL_UI;

  return (
    <section id="company" className="section" data-screen-label="Company">
      <div className="container">
        <SectionHead label={t.label} title={t.title} paragraphs={t.text} />

        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="card" style={{ padding: "28px 28px 12px" }}>
            <div className="label label--teal" style={{ marginBottom: 8 }}>{t.panelLabel}</div>
            <Facts rows={t.rows} />
          </div>

          <div className="stack-4" style={{ gap: 20 }}>
            {/* The registry has a page in each language, so the address is in the texts. */}
            <Link href={window.LL_T.registry} className="btn btn--solid" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>
              {t.verify}
            </Link>
            <p className="body" style={{ margin: 0 }}><Rich value={t.verifyHint} /></p>
            <p className="small" style={{ margin: 0, paddingTop: 16, borderTop: "1px solid var(--rule)" }}>{t.disambiguation}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Contact() {
  const t = window.LL_T.contact;
  const { Link, SectionHead } = window.LL_UI;
  const { MAIL, LINKS } = window.LL_DATA;

  return (
    <section id="contact" className="section section--warm" data-screen-label="Contact">
      <div className="container">
        <SectionHead label={t.label} title={t.title} paragraphs={[t.intro]} />

        <div className="grid-2" style={{ alignItems: "start" }}>
          <div>
            <Facts rows={t.rows} />
            <p className="small" style={{ margin: "16px 0 0" }}>{t.footnote}</p>
          </div>

          <div className="stack-4" style={{ gap: 28 }}>
            <a href={MAIL.general} className="btn btn--solid" style={{ alignSelf: "flex-start" }}>
              {t.button} <span className="arrow">→</span>
            </a>
            <div className="card" style={{ padding: 24 }}>
              <div className="label" style={{ marginBottom: 8 }}>{t.arkLabel}</div>
              <p className="body" style={{ margin: "0 0 16px" }}>{t.arkText}</p>
              <Link href={LINKS.arkContact} className="text-link">{t.arkLink}</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

window.LL_Company = Company;
window.LL_Contact = Contact;
