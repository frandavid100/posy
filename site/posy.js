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
  // The website of Leaf, in its own repository, uses the same names.
  const front = { icon: ".icon", words: ".feature > div:not(.figure)", shot: ".shot" };
  const inside = { field: ".sky", icon: ".icon", "words-app": ".intro", shot: ".shot", bar: "nav" };
  function name(view, app) {
    const suite = view.classList.contains("suite");
    const scope = view.querySelector(suite ? `#${app}, #${app}-en` : ".hero");
    const box = scope?.getBoundingClientRect();
    if (!box || box.bottom < 0 || box.top > innerHeight) return () => {};
    const named = suite ? [[scope, "field"]] : [];
    for (const [key, selector] of Object.entries(suite ? front : inside)) named.push([scope.querySelector(selector), key]);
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
