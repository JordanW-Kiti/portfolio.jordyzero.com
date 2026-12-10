// Portfolio: light/dark theme (same choice as the JORDY ZERO store: "zero-theme"), mobile menu, remembered language.
const root = document.documentElement;
const systemDark = matchMedia("(prefers-color-scheme: dark)");

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

// Theme
const themeButton = document.getElementById("theme");
const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches;
const updateTheme = () => themeButton?.setAttribute("aria-pressed", String(isDark()));
themeButton?.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  write("zero-theme", root.dataset.theme);
  updateTheme();
});
systemDark.addEventListener("change", updateTheme);
updateTheme();

// Mobile menu (styles come from the store stylesheet)
const menuButton = document.getElementById("menu-toggle");
root.classList.add("mobile-menu-ready");
const setMenu = open => {
  root.classList.toggle("menu-open", open);
  menuButton?.setAttribute("aria-expanded", String(open));
};
menuButton?.addEventListener("click", () => setMenu(!root.classList.contains("menu-open")));
document.getElementById("main-navigation")?.addEventListener("click", event => {
  if (event.target instanceof Element && event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", event => { if (event.key === "Escape") setMenu(false); });
matchMedia("(min-width: 721px)").addEventListener("change", () => setMenu(false));

// Works: no right-click "Save as", no dragging images out, and no shortcuts for saving the page, viewing its source
// or opening the inspector (F12, Ctrl+Shift+I/J/C, Ctrl+U, Ctrl+S, and Cmd+Option+I/J/C, Cmd+Option+U, Cmd+S on a Mac).
// This only slows down copying: the files a browser shows can never be fully hidden.
const isWork = target => target instanceof Element && target.closest("img, video, picture, .pf-media, .pf-gallery, .pf-viewer");
document.addEventListener("contextmenu", event => { if (isWork(event.target)) event.preventDefault(); });
document.addEventListener("dragstart", event => { if (isWork(event.target)) event.preventDefault(); });
document.addEventListener("keydown", event => {
  // event.code, not event.key: on a Mac, Option changes the typed letter.
  const letter = event.code.startsWith("Key") ? event.code.slice(3) : "";
  const inspector = ((event.ctrlKey && event.shiftKey) || (event.metaKey && event.altKey)) && ["I", "J", "C"].includes(letter);
  const saveOrSource = (event.ctrlKey || event.metaKey) && ["S", "U"].includes(letter);
  if (event.key === "F12" || inspector || saveOrSource) event.preventDefault();
}, true);

// Loading screen, home page only (same as the JORDY ZERO store): full on the first visit, short on later visits,
// not again while browsing the same visit. ?intro replays the full version, ?intro=short the later-visit version.
const loader = document.getElementById("loader");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const heroVideo = document.querySelector(".hero-video");
const LOADER_GRID_AT = 3050;
const LOADER_SHORT_SKIP = 2400;
// No extra wait for the hero film after the intro: its poster shows until it plays.
const LOADER_VIDEO_WAIT = 0;
const readSession = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
const writeSession = (key, value) => { try { sessionStorage.setItem(key, value); } catch {} };

function runLoader() {
  if (!loader) return;
  const forced = new URLSearchParams(location.search).get("intro");
  const seenThisVisit = forced === null && readSession("zero-portfolio-intro") === "1";
  const seenBefore = forced === null ? read("zero-portfolio-intro") === "1" : forced === "short";
  writeSession("zero-portfolio-intro", "1");
  write("zero-portfolio-intro", "1");
  if (seenThisVisit || reducedMotion.matches) {
    loader.classList.add("is-skipped");
    return;
  }
  loader.classList.add("is-driven");
  const short = seenBefore;
  if (short) loader.classList.add("is-short");
  const loaderAnimations = () => loader.getAnimations({ subtree: true });
  const clock = loaderAnimations().find(animation => animation.animationName === "loader-clock");
  const started = performance.now();
  const elapsed = () => clock ? clock.currentTime ?? 0 : performance.now() - started;

  // 1 The logo appears, filled (no outline): it fades in while growing slightly.
  const logo = loader.querySelector(".loader-logo");
  logo.animate([
    { opacity: 0, scale: 0.86 },
    { opacity: 1, scale: 1 },
  ], { duration: 900, delay: 150, easing: "cubic-bezier(0.2, 0, 0.2, 1)", fill: "both" });
  if (short) loaderAnimations().forEach(animation => { animation.currentTime = (animation.currentTime || 0) + LOADER_SHORT_SKIP; });

  // 2 The counter follows the time, then waits at 99 for the intro film to be ready.
  const count = document.getElementById("loader-count");
  const videoReady = () => !heroVideo || heroVideo.readyState >= 3 || heroVideo.error;
  let gridStarted = false;
  function tick() {
    if (gridStarted) return;
    const progress = Math.max(0, Math.min(1, (elapsed() - 200) / (LOADER_GRID_AT - 600)));
    const value = Math.round(100 * (1 - (1 - progress) ** 2));
    count.textContent = String(videoReady() ? value : Math.min(99, value)).padStart(3, "0");
    if (elapsed() >= LOADER_GRID_AT && (videoReady() || elapsed() >= LOADER_GRID_AT + LOADER_VIDEO_WAIT)) startGrid();
    if (!gridStarted) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  heroVideo?.addEventListener("canplay", () => { if (elapsed() >= LOADER_GRID_AT) startGrid(); }, { once: true });

  // 3 A click or a key skips straight to the grid.
  const skip = () => {
    for (const animation of loaderAnimations()) {
      if (animation !== clock && (animation.currentTime || 0) < LOADER_GRID_AT) animation.currentTime = LOADER_GRID_AT;
    }
    startGrid();
  };
  loader.addEventListener("click", skip);
  document.addEventListener("keydown", skip, { once: true });

  // 4 A black and white grid fills the screen in a diagonal wave, then empties onto the site.
  function startGrid() {
    if (gridStarted) return;
    gridStarted = true;
    count.textContent = "100";
    document.removeEventListener("keydown", skip);
    const columns = 12;
    const rows = Math.max(4, Math.round(columns * innerHeight / innerWidth));
    const grid = document.createElement("div");
    grid.className = "loader-cells";
    grid.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
    loader.append(grid);
    const easing = "cubic-bezier(0.7, 0, 0.2, 1)";
    const covered = 900;
    let last = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const cell = document.createElement("span");
        if ((row + column) % 2) cell.className = "is-dark";
        grid.append(cell);
        const wave = (row + column) * 32;
        cell.animate([{ transform: "scale(0)" }, { transform: "scale(1.02)" }], { duration: 300, delay: wave, easing, fill: "both" });
        const out = covered + 120 + wave + Math.random() * 120;
        cell.animate([{ transform: "scale(1.02)" }, { transform: "scale(0)" }], { duration: 300, delay: out, easing, fill: "forwards" });
        last = Math.max(last, out + 300);
      }
    }
    setTimeout(() => loader.classList.add("is-covered"), covered);
    setTimeout(() => loader.remove(), last + 50);
  }
}
runLoader();

// Photo viewer on project pages: click a picture to open it full screen, then arrows (buttons, keyboard or swipe)
// go through every picture of the project. Escape, the cross or a click beside the picture closes it.
const pictures = [...document.querySelectorAll(".pf-modules img")];
if (pictures.length) {
  const labels = {
    fr: { close: "Fermer", previous: "Photo précédente", next: "Photo suivante", open: "Agrandir la photo" },
    nl: { close: "Sluiten", previous: "Vorige foto", next: "Volgende foto", open: "Foto vergroten" },
    en: { close: "Close", previous: "Previous picture", next: "Next picture", open: "Enlarge picture" }
  }[root.lang] || {};
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
  const viewer = document.createElement("dialog");
  viewer.className = "pf-viewer";
  viewer.innerHTML = `
    <img class="pf-viewer-image" alt="">
    <button class="control pf-viewer-close" type="button" aria-label="${labels.close}">${icon("m6 6 12 12M6 18 18 6")}</button>
    <button class="control pf-viewer-previous" type="button" aria-label="${labels.previous}">${icon("M15 5 8 12l7 7")}</button>
    <button class="control pf-viewer-next" type="button" aria-label="${labels.next}">${icon("m9 5 7 7-7 7")}</button>
    <span class="pf-viewer-count mono" aria-live="polite"></span>`;
  document.body.append(viewer);
  const image = viewer.querySelector(".pf-viewer-image");
  const count = viewer.querySelector(".pf-viewer-count");
  let current = 0;
  const show = index => {
    current = (index + pictures.length) % pictures.length;
    image.src = pictures[current].currentSrc || pictures[current].src;
    image.alt = pictures[current].alt;
    count.textContent = `${String(current + 1).padStart(2, "0")} / ${String(pictures.length).padStart(2, "0")}`;
    // Preload the neighbours so the arrows feel instant.
    for (const offset of [1, -1]) new Image().src = pictures[(current + offset + pictures.length) % pictures.length].src;
  };
  const single = pictures.length < 2;
  viewer.querySelector(".pf-viewer-previous").hidden = single;
  viewer.querySelector(".pf-viewer-next").hidden = single;
  pictures.forEach((picture, index) => {
    picture.tabIndex = 0;
    picture.setAttribute("role", "button");
    picture.setAttribute("aria-label", `${labels.open}: ${picture.alt}`);
    const open = () => { show(index); viewer.showModal(); };
    picture.addEventListener("click", open);
    picture.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } });
  });
  viewer.querySelector(".pf-viewer-close").addEventListener("click", () => viewer.close());
  viewer.querySelector(".pf-viewer-previous").addEventListener("click", () => show(current - 1));
  viewer.querySelector(".pf-viewer-next").addEventListener("click", () => show(current + 1));
  viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
  let touchX = null;
  viewer.addEventListener("touchstart", event => { touchX = event.touches[0].clientX; }, { passive: true });
  viewer.addEventListener("touchend", event => {
    if (touchX === null) return;
    const distance = event.changedTouches[0].clientX - touchX;
    if (Math.abs(distance) > 40) show(current + (distance < 0 ? 1 : -1));
    touchX = null;
  });
  viewer.addEventListener("contextmenu", event => event.preventDefault());
}

// Site videos: play (muted) while at least 40% visible, pause otherwise. The visitor can unmute in the player.
const siteVideos = document.querySelectorAll("video[data-autoplay]");
if (siteVideos.length && "IntersectionObserver" in window) {
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const video = entry.target;
      if (entry.isIntersecting && !reducedMotion.matches) {
        if (video.preload === "none") video.preload = "auto";
        video.play().catch(() => {});
      } else if (!entry.isIntersecting) {
        video.pause();
      }
    }
  }, { threshold: 0.4 });
  siteVideos.forEach(video => watcher.observe(video));
}

// Anonymous visit count (no cookie; the server keeps no IP address): page, origin site, language, phone or computer.
try {
  const first = !sessionStorage.getItem("jz-visit");
  sessionStorage.setItem("jz-visit", "1");
  if (location.hostname.endsWith("jordyzero.com")) navigator.sendBeacon("https://stickyverse-updates.willyjordan-kiti.workers.dev/v1/visit", new Blob([JSON.stringify({
    page: location.pathname, ref: document.referrer, lang: document.documentElement.lang, device: matchMedia("(max-width: 720px)").matches ? "mobile" : "desktop", first,
  })], { type: "text/plain" }));
} catch {
  // Storage or beacon unavailable: the visit is simply not counted.
}

// Changes made from the dashboard (jordyzero.com/admin), read from the update server: hidden or deleted creations leave
// the grid (their own page shows a short notice); creations added there join the grid and open on /<lang>/creation/.
// Every value is written as plain text. Without an answer from the server the page stays as built.
(async () => {
  let portfolio;
  try {
    const response = await fetch("https://stickyverse-updates.willyjordan-kiti.workers.dev/v1/portfolio");
    if (!response.ok) return;
    portfolio = await response.json();
  } catch {
    return;
  }
  const lang = document.documentElement.lang || "fr";
  const pick = value => (value && (value[lang] || value.fr || value.en || value.nl)) || "";
  // Page texts changed in the dashboard, for this page's language only (an empty one keeps the built text).
  for (const [key, value] of Object.entries(portfolio.texts || {})) {
    if (value?.[lang]) document.querySelectorAll('[data-pf-text="' + key + '"]').forEach(element => { element.textContent = value[lang]; });
  }
  const node = (tag, className, text) => { const element = document.createElement(tag); if (className) element.className = className; if (text) element.textContent = text; return element; };
  const figure = (url, index, alt) => {
    const element = node("figure", "pf-media");
    const image = node("img");
    Object.assign(image, { src: url, alt, loading: index ? "lazy" : "eager", decoding: "async" });
    element.append(image);
    return element;
  };
  const renderBlock = (block, index, alt) => {
    if (block.type === "text") { const text = node("div", "pf-text", pick(block.text)); text.style.whiteSpace = "pre-line"; return text; }
    if (block.type === "button") {
      // Same markup as the buttons of the built pages; the server only lets https and mailto addresses through.
      const actions = node("div", "actions pf-actions");
      const link = node("a", "button");
      link.href = block.url;
      if (block.url.startsWith("https://") && !block.url.startsWith("https://portfolio.jordyzero.com")) Object.assign(link, { target: "_blank", rel: "noopener" });
      link.append(node("span", "", pick(block.label)));
      link.insertAdjacentHTML("beforeend", '<svg aria-hidden="true"><use href="#arrow"/></svg>');
      actions.append(link);
      return actions;
    }
    if (block.type === "row") {
      const row = node("div", "pf-row");
      for (const url of block.urls) { const cell = node("div"); cell.style.setProperty("--pf-flex", "1"); cell.append(figure(url, index, alt)); row.append(cell); }
      return row;
    }
    if (block.type === "video") {
      const element = node("figure", "pf-media");
      const video = node("video");
      Object.assign(video, { src: block.url, controls: true, playsInline: true, preload: "metadata", title: alt, disablePictureInPicture: true });
      video.setAttribute("controlslist", "nodownload noplaybackrate");
      video.style.cssText = "display:block;width:100%;max-height:85vh;margin:0 auto;background:#000";
      element.append(video);
      return element;
    }
    return block.type === "image" ? figure(block.url, index, alt) : null;
  };
  const notice = { fr: ["Cette création n'est plus visible.", "Voir les créations"], nl: ["Deze creatie is niet meer zichtbaar.", "Bekijk de creaties"], en: ["This creation is no longer shown.", "See the creations"] }[lang] || ["This creation is no longer shown.", "See the creations"];
  const gone = new Set([...portfolio.hidden, ...portfolio.deleted]);
  document.querySelectorAll(".pf-card[data-slug]").forEach(card => { if (gone.has(card.dataset.slug)) card.remove(); });
  const slug = location.pathname.split("/").filter(Boolean)[1];
  // New texts of built creations: on their cards and on their own page; an empty field keeps the built text.
  const edits = portfolio.edits || {};
  const setText = (parent, selector, value, make) => {
    if (!value || !parent) return;
    const target = parent.querySelector(selector) || make?.();
    if (target) target.textContent = value;
  };
  document.querySelectorAll(".pf-card[data-slug]").forEach(card => {
    const edit = edits[card.dataset.slug];
    if (!edit) return;
    setText(card, ".pf-card-title", pick(edit.title));
    setText(card, ".pf-card-category", pick(edit.category), () => card.querySelector(".pf-card-meta").appendChild(node("span", "pf-card-category")));
    setText(card, ":scope > p", pick(edit.description));
    const link = card.querySelector(".product-visual");
    if (pick(edit.title) && link) link.setAttribute("aria-label", pick(edit.title));
  });
  const head = document.querySelector(".pf-project:not(#pf-live-creation) .pf-project-head");
  if (slug && edits[slug] && head) {
    const edit = edits[slug];
    setText(head, "h1", pick(edit.title));
    setText(head, ".pf-category", pick(edit.category), () => head.querySelector("h1").insertAdjacentElement("beforebegin", node("span", "mono pf-category")));
    setText(head, ".pf-lead", pick(edit.description), () => head.appendChild(node("p", "pf-lead")));
    if (pick(edit.title)) document.title = document.title.replace(/^[^|]*\|/, `${pick(edit.title)} |`);
  }
  // New layout of a built creation: "keep" blocks put back the built block number index, the others are new.
  const builtModules = document.querySelector(".pf-project:not(#pf-live-creation) .pf-modules");
  if (slug && edits[slug]?.blocks?.length && builtModules) {
    const original = [...builtModules.children];
    builtModules.replaceChildren(...edits[slug].blocks.map((block, index) => (block.type === "keep" ? original[block.index] : renderBlock(block, index + 1, pick(edits[slug].title) || document.querySelector("h1")?.textContent || ""))).filter(Boolean));
  }
  if (slug && gone.has(slug) && document.querySelector(".pf-project:not(#pf-live-creation)")) {
    const section = node("section", "section wrap");
    const link = node("a", "button", notice[1]);
    link.href = `/${lang}/work/`;
    section.append(node("p", "pf-lead", notice[0]), link);
    document.getElementById("main").replaceChildren(section);
  }
  const added = portfolio.added.filter(item => !item.hidden);
  const grid = document.querySelector(".pf-cards");
  if (grid) {
    for (const item of added) {
      const card = node("article", "product pf-card");
      const link = node("a", "product-visual");
      link.href = `/${lang}/creation/?id=${encodeURIComponent(item.id)}`;
      link.setAttribute("aria-label", pick(item.title));
      const image = node("img");
      Object.assign(image, { src: item.images[0], alt: "", loading: "lazy", decoding: "async" });
      link.append(image);
      const meta = node("div", "product-meta pf-card-meta");
      meta.append(node("h2", "pf-card-title", pick(item.title)));
      if (pick(item.category)) meta.append(node("span", "pf-card-category", pick(item.category)));
      card.append(link, meta, node("p", "", pick(item.description)));
      grid.prepend(card);
    }
  }
  const live = document.getElementById("pf-live-creation");
  if (live) {
    const item = added.find(entry => entry.id === new URLSearchParams(location.search).get("id"));
    if (!item) { location.replace(`/${lang}/work/`); return; }
    document.title = `${pick(item.title)} | ${document.title}`;
    live.querySelector('[data-live="title"]').textContent = pick(item.title);
    live.querySelector('[data-live="category"]').textContent = pick(item.category);
    live.querySelector('[data-live="description"]').textContent = pick(item.description);
    // Layout built in the dashboard (blocks); older creations only have their list of images.
    const blocks = item.blocks?.length ? item.blocks : item.images.map(url => ({ type: "image", url }));
    live.querySelector('[data-live="images"]').replaceChildren(...blocks.map((block, index) => renderBlock(block, index, pick(item.title))));
  }
})();
