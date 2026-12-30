// Small shared pieces: texts of the chosen language, links, rich text, section headings.

// The HTML file sets two values before any of this runs:
//   LL_LANG  "en" or "zh", which texts to show
//   LL_ROOT  the way back to the site root, "" for English and "../" for the page in zh/
// LL_T then holds the texts. Each section takes its own part of them as `t`.
window.LL_T = window.LL_I18N[window.LL_LANG || "en"];
window.LL_ROOT = window.LL_ROOT || "";

// Links to a section, to another page here and mailto: all lack http(s) at the start.
function isExternal(href) {
  return /^https?:\/\//.test(href);
}

// Every off-site link opens in a new tab, safely, and says so to screen readers.
// \u00a0 is a space that cannot break, so the arrow never ends up alone on the next line.
function Link({ href, children, className, style }) {
  if (isExternal(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
        {children}
        <span aria-hidden="true">{"\u00a0↗"}</span>
        <span className="sr-only"> {window.LL_T.newTab}</span>
      </a>
    );
  }
  return <a href={href} className={className} style={style}>{children}</a>;
}

// Rich text lets a translation put a link or an emphasis anywhere in its sentence.
// value is one part or a list of parts. A part is one of:
//   "plain text"
//   { em: "emphasised text" }
//   { href: "https://...", text: "text of the link" }
function Rich({ value }) {
  const parts = Array.isArray(value) ? value : [value];
  return parts.map((part, i) => {
    if (typeof part === "string") return <React.Fragment key={i}>{part}</React.Fragment>;
    if (part.em) return <em key={i}>{part.em}</em>;
    return <Link key={i} href={part.href} className="text-link">{part.text}</Link>;
  });
}

// The heading of a section. title is rich text; paragraphs is a list of plain texts
// shown under it.
function SectionHead({ label, title, paragraphs = [] }) {
  return (
    <div className="section-head">
      <span className="label">{label}</span>
      <div>
        <h2 className="display h2"><Rich value={title} /></h2>
        {paragraphs.map((paragraph, i) => <p key={i} className="lede">{paragraph}</p>)}
      </div>
    </div>
  );
}

window.LL_UI = { Link, Rich, SectionHead };
