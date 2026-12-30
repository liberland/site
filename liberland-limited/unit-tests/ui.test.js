// Tests of src/ui.jsx and src/contact.jsx: links, rich text, lists of facts.
// Run: npm run test:unit

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { React, loadSite, draw } = require("./load-site");

const site = loadSite();
const { Link, Rich } = site.LL_UI;
const h = React.createElement;

test("a link to another site opens safely in a new tab and says so", () => {
  const [link, , note] = draw(h(Link, { href: "https://ark.ll.land/" }, "Ark"));

  assert.equal(link.props.target, "_blank");
  assert.match(link.props.rel, /noopener/); // the other site gets no access to ours
  // The arrow is a picture for the eyes, the words are for screen readers.
  assert.equal(note.props.className, "sr-only");
  assert.equal(note.text, " (opens in a new tab)");
});

test("the arrow of an outside link cannot end up alone on a new line", () => {
  // \u00a0 looks like a space in the code, so it is easily replaced by one.
  const arrow = draw(h(Link, { href: "https://ark.ll.land/" }, "Ark"))[1];

  assert.equal(arrow.text, "\u00a0↗");
});

test("our own links stay in the same tab", () => {
  for (const href of ["#events", "privacy/", "mailto:info@liberland.org"]) {
    const [link] = draw(h(Link, { href }, "Text"));
    assert.equal(link.props.target, undefined, href);
    assert.equal(link.text, "Text", href);
  }
});

test("rich text puts emphasis and links inside a sentence", () => {
  const sentence = ["Ask ", { em: "first" }, " by ", { href: "#contact", text: "e-mail" }, "."];

  const [paragraph, emphasis, link] = draw(h("p", null, h(Rich, { value: sentence })));

  assert.equal(paragraph.text, "Ask first by e-mail.");
  assert.equal(emphasis.tag, "em");
  assert.equal(emphasis.text, "first");
  assert.equal(link.props.href, "#contact");
});

test("rich text can also be one text or one link", () => {
  assert.equal(draw(h("p", null, h(Rich, { value: "Plain" })))[0].text, "Plain");
  assert.equal(draw(h(Rich, { value: { href: "#faq", text: "FAQ" } }))[0].props.href, "#faq");
});

/* ── Facts, the list of company details ──────────────────── */

// The value of a single row, as its tags.
const drawValue = value => {
  const tags = draw(h(site.Facts, { rows: [["Name", value]] }));
  return tags.slice(tags.findIndex(tag => tag.tag === "dd") + 1);
};

test("an address is shown one line under another", () => {
  assert.deepEqual(drawValue(["Room 1601", "Hong Kong"]).map(tag => [tag.tag, tag.text]), [
    ["div", "Room 1601"],
    ["div", "Hong Kong"],
  ]);
});

test("a sentence with a link in it stays one sentence", () => {
  // It is a list as well, but not a list of lines.
  const tags = drawValue(["Write to ", { href: "mailto:a@b.c", text: "a@b.c" }]);

  assert.deepEqual(tags.map(tag => tag.tag), ["a"]);
});
