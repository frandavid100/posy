// Movement and installation. Everything here is optional: without it, the pages work the same, just still.
(() => {
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // Which system is this? Phones, tablets and anything unknown keep the link to the download section.
  const ua = navigator.userAgent, platform = navigator.userAgentData?.platform || "";
  const os = /Android|iPhone|iPad|CrOS/.test(ua) || navigator.userAgentData?.mobile ? ""
    : /Windows/.test(platform + ua) ? "windows"
    : /mac/i.test(platform + ua) ? (navigator.maxTouchPoints > 1 ? "" : "mac")
    : /Linux/.test(platform + ua) && !/aarch64|armv/.test(ua) ? "linux" : "";
  if (os) root.dataset.os = os;

  function install() {
    if (!os) return;
    for (const link of document.querySelectorAll("a[data-linux]")) {
      if (link.dataset[os]) link.href = link.dataset[os];
      else link.hidden = true;
    }
    for (const text of document.querySelectorAll(".state[data-linux]")) text.textContent = text.dataset[os];
    if (os === "linux") for (const text of document.querySelectorAll(".state.file")) text.hidden = false;
  }

  // Short clips over the screenshots: each plays once when it comes into view, and stops on its last frame.
  function clips() {
    const still = calm.matches || navigator.connection?.saveData;
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const video = target.querySelector("video");
        if (!isIntersecting) { if (!video.ended) video.pause(); }
        else if (!still && !video.dataset.stopped && !video.ended) start(video);
      }
    }, { threshold: 0.6 });
    function start(video) {
      if (!video.src) video.src = video.dataset.src;
      video.play().catch(() => {});
    }
    for (const figure of document.querySelectorAll(".clip")) {
      const video = figure.querySelector("video"), button = figure.querySelector("button");
      const show = () => {
        const playing = !video.paused && !video.ended;
        button.classList.toggle("playing", playing);
        button.ariaLabel = playing ? button.dataset.pause : button.dataset.play;
      };
      button.hidden = false;
      button.addEventListener("click", () => {
        if (video.paused || video.ended) { delete video.dataset.stopped; start(video); }
        else { video.dataset.stopped = "1"; video.pause(); }
      });
      for (const event of ["play", "pause", "ended"]) video.addEventListener(event, show);
      video.addEventListener("playing", () => figure.classList.add("on"));
      seen.observe(figure);
    }
  }

  // Going from the front page to an app: its band, icon and screenshot become the top of its page, and back.
  const parts = {
    front: (view, app) => ({ field: `#${app}, #${app}-en`, icon: ".icon", words: ".feature > div:not(.figure)", shot: ".shot" }),
    app: () => ({ field: ".hero .sky", icon: ".hero .icon", "words-app": ".hero .intro", shot: ".hero .shot", bar: ".hero nav" }),
  };
  function name(view, app) {
    const front = view.classList.contains("suite");
    let scope = view;
    if (front) {
      scope = view.querySelector(`.band.${app}-band`);
      if (!scope) return () => {};
      const box = scope.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return () => {};
    }
    const named = [];
    for (const [key, selector] of Object.entries(parts[front ? "front" : "app"](view, app))) {
      const element = front && key === "field" ? scope : scope.querySelector(selector);
      if (element) { element.style.viewTransitionName = key; named.push(element); }
    }
    return () => named.forEach((element) => { element.style.viewTransitionName = ""; });
  }
  const appOf = (text) => /(stem|petal)/.exec(text || "")?.[1];
  window.posy = { name, appOf, calm };
  const here = () => document.body.classList.contains("suite") ? "" : appOf(document.body.className);
  let clicked = ""; // for browsers that do not say where the visitor is going
  addEventListener("click", (event) => { clicked = event.target.closest?.("a[href]")?.href || ""; });
  addEventListener("pageswap", (event) => {
    if (!event.viewTransition) return;
    const app = here() || appOf((event.activation?.entry?.url || clicked).split("/").pop());
    if (app) event.viewTransition.finished.finally(name(document.body, app));
    try { sessionStorage.from = here() || ""; } catch {}
  });
  addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) return;
    let from = "";
    try { from = sessionStorage.from; } catch {}
    const app = here() || from;
    if (!app) return;
    const clear = name(document.body, app);
    event.viewTransition.finished.finally(clear);
  });
  addEventListener("DOMContentLoaded", () => { install(); clips(); });
})();
