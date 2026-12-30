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
    // Where an app has nothing for this system yet, the button keeps leading to its download section.
    for (const link of document.querySelectorAll("a[data-linux]")) if (link.dataset[os]) link.href = link.dataset[os];
    for (const button of document.querySelectorAll("[data-next]")) installAll(button);
    if (os === "linux") for (const text of document.querySelectorAll(".state")) text.hidden = false;
  }

  // One button for all the apps. Browsers open one store page, or start one download, for each click,
  // so every click takes care of one app and leaves the next one ready.
  function installAll(button) {
    const page = button.closest(".suite"), first = button.textContent;
    const apps = [...page.querySelectorAll(".band a[data-linux]")].filter((link) => link.dataset[os])
      .map((link) => ({ link: link.dataset[os], id: link.closest(".band").id.split("-")[0] }));
    let turn = 0;
    const show = () => {
      const { link, id } = apps[turn];
      button.href = link;
      button.textContent = turn ? button.dataset.next + id[0].toUpperCase() + id.slice(1) : first;
    };
    button.addEventListener("click", () => {
      const icons = page.querySelector(".trio");
      if (!turn) for (const icon of icons.children) icon.classList.remove("done");
      icons.querySelector(`[data-app=${apps[turn].id}]`).classList.add("done");
      turn = (turn + 1) % apps.length;
      setTimeout(show); // once the browser has followed the link
    });
    show();
    button.parentNode.hidden = false;
    const hint = page.querySelector(".hint");
    hint.textContent = hint.dataset[os];
    hint.hidden = false;
  }

  // Short clips over the screenshots. Each one plays while it is in view, rests on its last frame and starts again.
  // The files are smaller than the screenshots, so there is no need to spare them.
  function clips() {
    const figures = [...document.querySelectorAll(".clip")];
    const start = (figure) => {
      const video = figure.querySelector("video");
      if (!video.src) video.src = video.dataset.src;
      if (video.ended) { figure.classList.remove("on"); video.currentTime = 0; }
      figure.dataset.running = "1";
      show(figure);
      video.play().catch(() => { if (video.paused) stop(figure); });
    };
    const stop = (figure) => {
      clearTimeout(figure.rest);
      delete figure.dataset.running;
      figure.querySelector("video").pause();
      show(figure);
    };
    const show = (figure) => {
      const button = figure.querySelector("button"), running = "running" in figure.dataset;
      button.classList.toggle("playing", running);
      button.ariaLabel = running ? button.dataset.pause : button.dataset.play;
    };
    const wanted = (figure) => figure.inView && !figure.stopped && !calm.matches;
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        target.inView = isIntersecting;
        if (!isIntersecting) stop(target);
        else if (wanted(target)) start(target);
      }
    }, { threshold: 0.4 });
    for (const figure of figures) {
      const video = figure.querySelector("video"), button = figure.querySelector("button");
      button.hidden = false;
      button.addEventListener("click", (event) => {
        figure.stopped = "running" in figure.dataset;
        figure.stopped ? stop(figure) : start(figure);
      });
      video.addEventListener("playing", () => figure.classList.add("on"));
      video.addEventListener("ended", () => {
        if (wanted(figure)) figure.rest = setTimeout(() => start(figure), 2500);
        else stop(figure);
      });
      seen.observe(figure);
    }
    // Some phones only let a video play after a touch, and a page that comes back from memory is paused.
    const resume = () => { for (const figure of figures) if (wanted(figure) && !("running" in figure.dataset)) start(figure); };
    addEventListener("touchend", (event) => { if (!event.target.closest(".clip button")) resume(); }, { passive: true });
    addEventListener("pageshow", (event) => { if (event.persisted) { figures.forEach(stop); resume(); } });
    // The bouquet rests while nobody is looking at it.
    const rest = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) target.classList.toggle("away", !isIntersecting);
    });
    for (const bouquet of document.querySelectorAll(".bouquet")) rest.observe(bouquet);
  }

  // Going from the front page to an app: its band, icon and screenshot become the top of its page, and back.
  const front = { icon: ".icon", words: ".feature > div:not(.figure)", shot: ".shot" };
  const inside = { field: ".sky", icon: ".icon", "words-app": ".intro", shot: ".shot", bar: "nav" };
  function name(view, app) {
    const suite = view.classList.contains("suite");
    const scope = view.querySelector(suite ? `#${app}, #${app}-en` : ".hero");
    const box = scope?.getBoundingClientRect();
    if (!box || box.bottom < 0 || box.top > innerHeight) return () => {};
    const named = suite ? [[scope, "field"]] : [];
    for (const [key, selector] of Object.entries(suite ? front : inside)) named.push([scope.querySelector(selector), key]);
    for (const figure of scope.querySelectorAll(".clip.on")) figure.classList.remove("on"); // the still picture travels
    for (const [element, key] of named) element.style.viewTransitionName = key;
    return () => named.forEach(([element]) => { element.style.viewTransitionName = ""; });
  }
  const appOf = (text) => /leaf|stem|petal/.exec(text || "")?.[0];
  window.posy = { name, appOf, calm };
  const here = () => document.body.classList.contains("suite") ? "" : appOf(document.body.className);
  let clicked = ""; // for browsers that do not say where the visitor is going
  addEventListener("click", (event) => { clicked = event.target.closest?.("a[href]")?.href || ""; });
  addEventListener("pageswap", (event) => {
    if (!event.viewTransition) return;
    const app = here() || appOf((event.activation?.entry?.url || clicked).split("#")[0]);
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
