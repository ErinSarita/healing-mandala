/* The modality card: one card per healing modality, built from the data in modalities.js (made by build.py).
   Kept apart from the mandala so other mandalas can load the same card:

     <script src="https://erinsarita.github.io/healing-mandala/modalities.js"></script>
     <script src="https://erinsarita.github.io/healing-mandala/modality-card.js"></script>
     ...
     el.innerHTML = ModalityCard.render(MODALITIES.modalities[0], MODALITIES);

   The card brings its own styles. It uses the host page's colour tokens when they exist
   (--surface, --ink, --muted, --line, --bg, --display, --body) and each type's colours as
   --t-<type> (the deeper colour) and --t-<type>-tint (the lighter one), with fallbacks. */
(function(){
  "use strict";

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const typeKey = t => String(t).toLowerCase().replace(/[^a-z]+/g, "");

  // Web addresses written without https://, such as "iahp.com" or "emdria.org/find-an-emdr-therapist".
  const URL = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com|org|net|info|edu|de|uk|co\.uk)(?:\/[\w\-./%#?=&]*[\w/])?)/gi;
  // Names in the sheet that stand for a directory named in the brief.
  const NAMED = {"APPPAH Practitioner Directory": "https://birthpsychology.com/directory-map/"};

  function linked(text){
    let html = "", last = 0;
    for (const [name, href] of Object.entries(NAMED)) {
      const i = text.indexOf(name);
      if (i >= 0 && !URL.test(text)) {
        URL.lastIndex = 0;
        return esc(text.slice(0, i)) + `<a href="${href}" target="_blank" rel="noopener">${esc(name)}</a>` + esc(text.slice(i + name.length));
      }
      URL.lastIndex = 0;
    }
    text.replace(URL, (m, _u, i) => {
      const href = /^https?:/i.test(m) ? m : "https://" + m;
      html += esc(text.slice(last, i)) + `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(m)}</a>`;
      last = i + m.length; return m;
    });
    return html + esc(text.slice(last));
  }

  // "Does it hurt? No, the touch is very light. Is it safe? ..." -> question and answer pairs, words unchanged
  function qa(text){
    const parts = text.match(/[^.?!]+(?:[.?!]+|$)/g) || [];
    const pairs = [];
    parts.map(s => s.trim()).filter(Boolean).forEach(s => {
      if (s.endsWith("?") || !pairs.length) pairs.push({q: s.endsWith("?") ? s : "", a: s.endsWith("?") ? "" : s});
      else pairs[pairs.length - 1].a += (pairs[pairs.length - 1].a ? " " : "") + s;
    });
    if (!pairs.some(p => p.q)) return `<p>${esc(text)}</p>`;
    return `<dl class="mc-qa">${pairs.map(p => (p.q ? `<dt>${esc(p.q)}</dt>` : "") + (p.a ? `<dd>${esc(p.a)}</dd>` : "")).join("")}</dl>`;
  }

  function section(title, body, cls){
    return body ? `<section class="mc-sec${cls ? " " + cls : ""}"><h3>${title}</h3>${body}</section>` : "";
  }
  // Tap-to-define: the first use of each glossary word in a card becomes a small button.
  let GL = [], GLsrc = null, used = new Set();
  const rx = f => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[- ]/g, "[- ]");
  function setGlossary(list){
    if (list === GLsrc) return;
    GLsrc = list;
    GL = (list || []).map(g => ({...g, re: new RegExp("\\b(?:" + g.forms.map(rx).join("|") + ")\\b", "i")}));
  }
  function gloss(html){
    const hold = [];
    for (const g of GL) {
      if (used.has(g.term)) continue;
      const hit = html.match(g.re);
      if (!hit) continue;
      used.add(g.term);
      hold.push(`<button type="button" class="mc-term" aria-expanded="false" data-term="${esc(g.term)}" data-def="${esc(g.def)}">${hit[0]}</button>`);
      html = html.slice(0, hit.index) + "\u0000" + (hold.length - 1) + "\u0000" + html.slice(hit.index + hit[0].length);
    }
    return html.replace(/\u0000(\d+)\u0000/g, (_, i) => hold[i]);
  }
  const text = t => gloss(esc(t));
  const para = t => t ? `<p>${text(t)}</p>` : "";
  const placeholder = what => `<p class="mc-todo"><span class="mc-flag">Placeholder</span> ${what}</p>`;

  // One general line the host page can show, for example in its About section.
  const CRISIS = "Thoughts of self-harm, severe depression, or a medical emergency: call or text 988, or call 911.";
  function crisisLine(){
    return `<p class="mc-crisis">${esc(CRISIS)}</p>`;
  }
  // a heart held in an open hand
  const CARE_ICON = `<svg class="mc-reach-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 11C9.5 9.2 8 7.9 8 6.3 8 5.1 8.9 4.2 10 4.2c.9 0 1.6.5 2 1.2.4-.7 1.1-1.2 2-1.2 1.1 0 2 .9 2 2.1 0 1.6-1.5 2.9-4 4.7z" fill="currentColor" fill-opacity=".22"/><path d="M3 14h3l3 1h3.2a1.5 1.5 0 0 1 0 3H9"/><path d="M12.2 18l4.6-1.8 2.7-1.4a1.4 1.4 0 0 1 1.5 2.3l-5.6 3.3a3 3 0 0 1-2.3.4L6 19.5H3"/></svg>`;

  // Each stage of life keeps its colour from the wheel's rings (--when-0 to --when-5) when the host page has them.
  const stColor = j => j < 0 ? "" : `--st:var(--when-${j});--st-ink:var(--when-${j}-ink)`;

  // the "Who it is for" groups as small chips, in the site's order
  function whoChips(m, data){
    const groups = ((data && data.who) || []).filter(g => (m.whoGroups || []).includes(g.id));
    return groups.length ? `<ul class="mc-who" aria-label="Groups">${groups.map(g => `<li>${esc(g.label)}</li>`).join("")}</ul>` : "";
  }
  // the articles this card draws on, numbered as in the References list in About
  function sources(m, data){
    const refs = ((data && data.references) || []).map((r, i) => ({...r, n: i + 1})).filter(r => (r.citedIn || []).includes(m.name));
    if (!refs.length) return "";
    const cite = t => esc(t).replace(/\*([^*]+)\*/g, "<i>$1</i>");
    return section("Sources", `<ol class="mc-src">${refs.map(r => `<li><a class="mc-srcn" href="#ref-${r.n}" data-ref="${r.n}" aria-label="Reference ${r.n} in the References list">${r.n}</a><span>${cite(r.cite)}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener">Open the article</a>` : ""}</span></li>`).join("")}</ol>`);
  }
  function render(m, data){
    setGlossary(data && data.glossary); used = new Set();
    const k = typeKey(m.type);
    const stages = (data && data.stages) || m.stages.map(s => s.stage);
    const fits = new Map(m.stages.map(s => [s.stage, s.text]));
    // only the stages where it may fit, in life order, side by side
    const strip = `<ol class="mc-strip" aria-hidden="true">${stages.map((s, j) => fits.has(s) ?
      `<li class="on" style="${stColor(j)}"><span>${esc(s)}</span></li>` : "").join("")}</ol>`;
    const when = strip + `<ul class="mc-when">${m.stages.map(s => `<li style="${stColor(stages.indexOf(s.stage))}"><b>${text(s.stage)}</b> ${text(s.text)}</li>`).join("")}</ul>`;
    const find = m.find ? `<ul class="mc-find">${m.find.split(/\s*\|\s*/).filter(Boolean).map(x => `<li>${linked(x)}</li>`).join("")}</ul>` : "";

    return `<article class="mc" style="--mc-c:var(--t-${k}, #6E8B57);--mc-tint:var(--t-${k}-tint, #CFDDBE)">
  <header class="mc-head">
    <div class="mc-tags"><span class="mc-type">${esc(m.type)}</span>${(m.alsoTypes || []).length ? `<span class="mc-alsolbl">Also draws on</span>${m.alsoTypes.map(t => { const tk = typeKey(t); return `<span class="mc-type mc-also" style="--mc-c:var(--t-${tk}, #6E8B57);--mc-tint:var(--t-${tk}-tint, #CFDDBE)">${esc(t)}</span>`; }).join("")}` : ""}</div>
    <h2 tabindex="-1">${esc(m.name)}</h2>
    <p class="mc-def">${text(m.overview || m.definition)}</p>
  </header>
  ${m.overview ? "" : section("In plain words", para(m.plain), "mc-plain")}
  <div class="mc-two">
    ${section("Who it is for", whoChips(m, data) + para(m.who) + (m.fathers ? `<p class="mc-fathers">${text(m.fathers)}</p>` : ""))}
    ${section("What it addresses", para(m.addresses))}
  </div>
  ${section("When it may fit", when)}
  ${section("What a session looks like", para(m.session))}
  ${/* Hidden for now while Erin decides whether to keep it. To show it again, replace this whole line with:
     ${section("Questions a family might ask", m.questions ? qa(m.questions) : "")}  */ ""}
  ${section("Be careful about", para(m.careful), "mc-care")}
  <div class="mc-path">
    <section class="mc-step"><h3><span class="mc-n">1</span>Explore it yourself</h3>${m.selfHelp ? para(m.selfHelp) : placeholder("Self-help elements are not filled in for this modality yet.")}</section>
    <section class="mc-step"><h3><span class="mc-n">2</span>Go deeper with a practitioner</h3>
      ${m.practitioner ? `<h4>Who can practice it</h4>${para(m.practitioner)}` : ""}
      ${find ? `<h4>Find a practitioner</h4>${find}` : ""}
    </section>
    <section class="mc-step mc-reach"><h3><span class="mc-n">3</span>Reach out if${CARE_ICON}</h3>${m.reachOut ? para(m.reachOut) : placeholder("“Reach out if” is not filled in for this modality yet.")}</section>
  </div>
  <div class="mc-roots">
    ${section("Founder or key figures", para(m.founder))}
    ${section("Origin", para(m.origin))}
    ${sources(m, data)}
  </div>
</article>`;
  }

  const CSS = `
.mc{display:grid;gap:16px}
.mc{--mc-surface:var(--surface,#fff);--mc-ink:var(--ink,#2E3A2B);--mc-muted:var(--muted,#5C6655);--mc-line:var(--line,#DEDACB);--mc-bg:var(--bg,#F5F3EC)}
.mc h2{font-family:var(--display,Georgia,serif);font-weight:400;font-size:32px;line-height:1.12;margin:0;text-wrap:balance}
.mc h2:focus{outline:none}
.mc h3{margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--mc-muted);font-weight:700}
.mc h4{margin:6px 0 0;font-size:13px;font-weight:700;color:var(--mc-ink)}
.mc p{margin:0}
.mc-head{display:grid;gap:10px;border-top:6px solid var(--mc-c);padding-top:14px}
.mc-def{font-size:17px}
.mc-tags{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mc-type{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--mc-ink);background:var(--mc-tint);border-radius:999px;padding:3px 11px 3px 8px}
.mc-type::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--mc-c)}
.mc-alsolbl{font-size:12px;color:var(--mc-muted);margin-left:4px}
.mc-also{background:transparent;box-shadow:inset 0 0 0 1.5px var(--mc-tint)}
.mc-sec{display:grid;gap:6px;align-content:start}
.mc-plain{background:color-mix(in srgb, var(--mc-tint) 55%, var(--mc-surface));border-radius:12px;padding:12px 14px}
.mc-plain p{font-size:16.5px}
.mc-two{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.mc-who{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 8px;padding:0;list-style:none}
.mc-fathers{margin:8px 0 0;font-size:.94em;color:var(--mc-muted)}
.mc-who li{font-size:12.5px;font-weight:600;color:var(--who-ink,#3A2E28);background:var(--who-bg,#FBE3D6);border:1px solid var(--who-line,#EDBFA5);border-radius:999px;padding:1px 10px;margin:0}
@media (max-width:520px){.mc-two{grid-template-columns:1fr}}
.mc-strip{list-style:none;margin:2px 0 4px;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.mc-strip li{font-size:12px;line-height:1.2;text-align:center;padding:6px 14px;border-radius:8px;margin:0}
.mc-strip li.on{background:var(--st,var(--mc-tint));border:2px solid var(--st,var(--mc-c));color:var(--st-ink,var(--mc-ink));font-weight:700}
.mc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.mc-when{margin:0;padding:0;list-style:none;display:grid;gap:5px}
.mc-when li{position:relative;padding-left:22px}
.mc-when li::before{content:"";position:absolute;left:0;top:.3em;width:13px;height:13px;border-radius:50%;background:var(--st,var(--mc-c))}
.mc-when b{font-weight:700}
.mc-qa{margin:0;display:grid;gap:4px}
.mc-qa dt{font-family:var(--display,Georgia,serif);font-size:17px;margin-top:4px}
.mc-qa dd{margin:0 0 4px;color:var(--mc-ink)}
.mc-care{border:1px solid var(--mc-line);border-radius:12px;padding:12px 14px}
.mc-path{display:grid;gap:10px;margin-top:4px}
.mc-step{display:grid;gap:6px;background:var(--mc-surface);border:1px solid var(--mc-line);border-radius:14px;padding:14px 16px}
.mc-step h3{display:flex;align-items:center;gap:10px;font-family:var(--display,Georgia,serif);font-size:20px;font-weight:400;letter-spacing:0;text-transform:none;color:var(--mc-ink)}
.mc-n{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--mc-tint);color:var(--mc-ink);font-family:var(--body,system-ui,sans-serif);font-size:13px;font-weight:700;flex:none}
.mc-find{margin:0;padding-left:18px;display:grid;gap:5px}
/* Reach out if: the same box as the other steps, with a small icon and the general line under a dotted rule */
.mc-reach-ic{margin-left:auto;width:28px;height:28px;flex:none;color:var(--mc-muted,#5C6655)}
.mc-crisis{margin:0;font-size:14.5px;line-height:1.5;border-top:1px dashed var(--mc-line,#DEDACB);padding-top:8px;margin-top:2px}
.mc-crisis a{font-weight:700;color:inherit;text-underline-offset:2px}
.mc a{color:var(--mc-ink);text-underline-offset:2px;overflow-wrap:anywhere}
.mc-flag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mc-muted);border:1px dashed var(--mc-muted);border-radius:5px;padding:0 5px;margin-left:4px;line-height:1.6;vertical-align:1px}
.mc-todo{color:var(--mc-muted);font-size:14.5px;border:1px dashed var(--mc-line);border-radius:10px;padding:8px 10px}
.mc-todo .mc-flag{margin:0 4px 0 0}
.mc{position:relative}
.mc-term{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:help;text-decoration:underline dotted;text-decoration-color:var(--mc-c);text-decoration-thickness:2px;text-underline-offset:3px}
.mc-term[aria-expanded="true"]{background:var(--mc-tint);border-radius:3px;color:var(--mc-ink)}
.mc-term:focus-visible{outline:2px solid var(--mc-c);outline-offset:2px;border-radius:3px}
.mc-tip{position:absolute;z-index:5;width:max-content;max-width:min(300px,calc(100% - 8px));background:var(--mc-surface);color:var(--mc-ink);border:1px solid var(--mc-c);border-radius:10px;padding:9px 12px;font-size:14.5px;line-height:1.45;box-shadow:0 6px 20px rgba(0,0,0,.14);text-transform:none;letter-spacing:normal;font-weight:400}
.mc-tip b{display:block;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--mc-muted);margin-bottom:2px}
.mc-roots{display:grid;gap:12px;border-top:1px solid var(--mc-line);padding-top:14px;font-size:14.5px}
.mc-roots p{color:var(--mc-ink)}
.mc-src{margin:2px 0 0;padding:0;list-style:none;display:grid;gap:8px;font-size:13.5px;line-height:1.5;color:var(--mc-ink)}
.mc-src li{display:flex;gap:10px;align-items:baseline;margin:0}
.mc-srcn{flex:none;display:inline-grid;place-items:center;min-width:22px;height:22px;border-radius:999px;background:var(--who-bg,#FBE3D6);border:1px solid var(--who-line,#EDBFA5);color:var(--who-ink,#3A2E28)!important;font-size:12px;font-weight:700;text-decoration:none}
.mc-srcn:hover,.mc-srcn:focus-visible{outline:2px solid var(--mc-ink);outline-offset:1px}
`;
  function injectCSS(){
    if (document.getElementById("mc-style")) return;
    const s = document.createElement("style"); s.id = "mc-style"; s.textContent = CSS;
    document.head.prepend(s);   // first, so the host page can override any of it
  }
  if (typeof document !== "undefined") injectCSS();

  // One definition bubble at a time, placed under the word inside its card.
  let openBtn = null;
  function closeTip(returnFocus){
    const t = document.getElementById("mc-tip");
    if (t) t.remove();
    if (openBtn) { openBtn.setAttribute("aria-expanded", "false"); openBtn.removeAttribute("aria-describedby"); if (returnFocus) openBtn.focus(); }
    openBtn = null;
  }
  function openTip(b){
    const card = b.closest(".mc"); if (!card) return;
    const t = document.createElement("span");
    t.id = "mc-tip"; t.className = "mc-tip"; t.setAttribute("role", "tooltip");
    t.innerHTML = `<b>${esc(b.dataset.term)}</b>${esc(b.dataset.def)}`;
    card.appendChild(t);
    const c = card.getBoundingClientRect(), r = b.getBoundingClientRect();
    const left = Math.max(4, Math.min(r.left - c.left, c.width - t.offsetWidth - 4));
    t.style.left = left + "px"; t.style.top = (r.bottom - c.top + 6) + "px";
    b.setAttribute("aria-expanded", "true"); b.setAttribute("aria-describedby", "mc-tip");
    openBtn = b;
  }
  if (typeof document !== "undefined") {
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest(".mc-term");
      if (e.target.closest && e.target.closest("#mc-tip")) return;
      const same = b && b === openBtn;
      closeTip(false);
      if (b && !same) openTip(b);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && openBtn) closeTip(true); });
    addEventListener("resize", () => closeTip(false));
  }

  window.ModalityCard = {render, typeKey, esc, linked, crisisLine, CRISIS, CARE_ICON};
})();
