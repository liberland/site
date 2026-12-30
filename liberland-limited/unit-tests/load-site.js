// Loads the site's own files in Node, without a browser, so that single
// functions can be tested.
//
// How it works: the src files are browser scripts, not modules. Babel (the same
// copy that the page uses) turns them into plain JavaScript, and they run in a
// separate context that looks to them like a browser window. Their top-level
// functions then become properties of that context.
//
// What is faked, and why:
//   - React's hooks. They work only while React is drawing a page. Here
//     useState remembers its value but nothing is drawn again, and useEffect
//     keeps the function in `effects`, so that a test runs it when it chooses.
//   - ReactDOM. The page is not drawn; the finished element is kept in `page`.
//   - document, location, localStorage. Only the few parts the site touches.
// createElement is the real one, so the tests see what React would see.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const React = require(path.join(ROOT, "vendor/react.production.min.js"));
const Babel = require(path.join(ROOT, "vendor/babel.min.js"));

const HTML = { en: "index.html", zh: "zh/index.html" };

function readHtml(lang) {
  return fs.readFileSync(path.join(ROOT, HTML[lang]), "utf8");
}

// The src files of a page, in the order its HTML loads them. Taken from the HTML
// itself, so a script that is missing there is missing here too.
function scriptsOf(lang) {
  const tags = readHtml(lang).matchAll(/<script type="text\/babel" src="(?:\.\.\/)?([^"]+)"/g);
  return [...tags].map(match => match[1]);
}

// Compiling is the slow part, so each file is compiled only once.
const compiled = new Map();
function compile(file) {
  if (!compiled.has(file)) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    // The presets Babel uses by itself for <script type="text/babel">.
    const { code } = Babel.transform(source, { presets: ["react", "env"], sourceType: "script" });
    compiled.set(file, code);
  }
  return compiled.get(file);
}

// A localStorage with the given content.
function fakeStorage(content = {}) {
  const stored = { ...content };
  return {
    stored,
    getItem: key => (key in stored ? stored[key] : null),
    setItem: (key, value) => { stored[key] = value; },
  };
}

// Returns a fresh "window" with one language version of the site loaded.
//   today    decides which events are upcoming
//   fakes    added to the window before anything runs
// Every test gets its own, so that no test can depend on another.
function loadSite({ lang = "en", today = "2026-10-25", fakes = {} } = {}) {
  const site = {
    effects: [],
    page: null,
    LL_LANG: lang,
    LL_ROOT: lang === "en" ? "" : "../",
    React: {
      ...React,
      useState(first) {
        const state = { value: first };
        return [state.value, value => { state.value = value; }];
      },
      useEffect: effect => { site.effects.push(effect); },
      useRef: first => ({ current: first }),
    },
    ReactDOM: { createRoot: () => ({ render: element => { site.page = element; } }) },
    document: { getElementById: () => null, documentElement: { dataset: {} } },
    location: { hash: "" },
    localStorage: fakeStorage(),
    // new Date() is the chosen day; new Date(something) works as usual.
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [`${today}T12:00:00`])); }
    },
    ...fakes,
  };
  site.window = site;
  vm.createContext(site);

  for (const file of scriptsOf(lang)) {
    vm.runInContext(compile(file), site, { filename: file });
  }
  return site;
}

// Runs every component inside a React element until only HTML tags are left,
// and returns them as a flat list in page order: [{ tag, props, text }, ...].
// text is all the text inside the tag, as the visitor would read it.
function draw(element) {
  const tags = [];

  function visit(node) {
    if (node === null || node === undefined || typeof node === "boolean") return "";
    if (Array.isArray(node)) return node.map(visit).join("");
    if (typeof node !== "object") return String(node);
    if (typeof node.type === "function") return visit(node.type(node.props));
    if (typeof node.type === "symbol") return visit(node.props.children); // Fragment

    const tag = { tag: node.type, props: node.props, text: "" };
    tags.push(tag);
    tag.text = visit(node.props.children);
    return tag.text;
  }

  visit(element);
  return tags;
}

module.exports = { ROOT, React, loadSite, draw, readHtml, scriptsOf, fakeStorage };
