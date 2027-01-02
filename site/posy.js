// Movement and installation. Everything here is optional: without it, the pages work the same, just still.
(() => {
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // The bare address opens in the visitor's language: the one chosen in the menu, or else the browser's.
  // Links to a page in a given language are left alone. Nothing is sent anywhere.
  if (/\/$/.test(location.pathname)) {
    let language = "";
    try { language = localStorage.language; } catch {}
    language ||= navigator.languages.map((tag) => tag.slice(0, 2).toLowerCase()).find((tag) => /^(en|es|de)$/.test(tag));
    if (/^(es|de)$/.test(language)) {
      try { sessionStorage.referrer = document.referrer; } catch {} // for the count below
      location.replace(language + ".html" + location.search + location.hash);
      return; // the page it leads to does the rest, and is the only one counted
    }
  }
  // The language menu opens without any help; this closes it on a click elsewhere, or with Escape.
  const shut = (keep) => { for (const menu of document.querySelectorAll(".langs[open]")) if (!menu.contains(keep)) menu.open = false; };
  addEventListener("keydown", (event) => {
    const menu = event.key === "Escape" && document.querySelector(".langs[open]");
    if (menu) { menu.open = false; menu.querySelector("summary").focus(); }
  });
  addEventListener("focusin", (event) => shut(event.target));
  addEventListener("click", (event) => {
    shut(event.target);
    const link = event.target.closest?.("nav a[hreflang]");
    if (link) try { localStorage.language = link.hreflang; } catch {}
  });

  // Which system is this? Phones, tablets and anything unknown keep the link to the download section.
  const ua = navigator.userAgent, platform = navigator.userAgentData?.platform || "";
  const os = /Android|iPhone|iPad|CrOS/.test(ua) || navigator.userAgentData?.mobile ? ""
    : /Windows/.test(platform + ua) ? "windows"
    : /mac/i.test(platform + ua) ? (navigator.maxTouchPoints > 1 ? "" : "mac")
    : /Linux/.test(platform + ua) && !/armv/.test(ua) ? "linux" : "";
  if (os) root.dataset.os = os;
  const handheld = /Android|iPhone|iPad|iPod/.test(ua) || navigator.userAgentData?.mobile || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);

  // The apps are for computers, so on a phone the button sends the link there instead.
  function sendAlong(button) {
    const url = button.parentNode.querySelector(".quiet").href, app = button.closest(".band").querySelector(".icon + h2 span").textContent.replace(",", "");
    const status = button.closest(".band").querySelector(".sent");
    button.textContent = button.dataset.send;
    button.ariaLabel = `${button.dataset.send}: ${app}`;
    button.role = "button";
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      if (navigator.share) {
        try { return await navigator.share({ title: app, url }); }
        catch (error) { if (error.name === "AbortError") return; }
      }
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = status.dataset.copied;
      } catch { status.textContent = url; } // at least it can be copied by hand
    });
  }

  function install() {
    if (handheld) for (const button of document.querySelectorAll("a[data-send]")) sendAlong(button);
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

  // Touch a flower or a leaf and it swings, on top of its own gentle sway.
  function touchable(bouquet) {
    const swing = (event) => {
      const plant = event.target.closest(".grow");
      if (!plant || calm.matches || plant.swinging) return;
      const box = plant.getBoundingClientRect(), way = event.clientX < box.left + box.width / 2 ? 1 : -1;
      plant.swinging = true;
      plant.animate({ rotate: [0, 9, -6, 3.5, -1.5, 0].map((turn) => `${turn * way}deg`) }, { duration: 1300, easing: "ease-in-out" })
        .finished.finally(() => { plant.swinging = false; });
    };
    bouquet.addEventListener("pointerdown", swing);
    bouquet.addEventListener("pointerover", (event) => { if (event.pointerType === "mouse") swing(event); });
  }

  // The papers take turns to come out of the folder while it is in view.
  // Without this script, or with less movement, the three are simply there.
  function tease(folder) {
    folder.classList.add("tease");
    new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.4) folder.classList.add("play");
      else if (!entry.isIntersecting) folder.classList.remove("play");
    }, { threshold: [0, 0.4] }).observe(folder);
  }

  // Going from the front page to an app: its band, icon and screenshot become the top of its page, and back.
  // The invitations at the end of each page do the same.
  const front = { icon: ".icon", words: ".feature > div:not(.figure)", shot: ".shot" };
  const inside = { field: ".sky", icon: ".icon", "words-app": ".intro", shot: ".shot", bar: "nav" };
  const card = { icon: "img", words: "span" };
  const visible = (element) => { const box = element?.getBoundingClientRect(); return box && box.bottom > 0 && box.top < innerHeight; };
  function name(view, app) {
    const suite = view.classList.contains("suite");
    const invitation = view.querySelector(`.others [data-app=${app}]`), invited = visible(invitation);
    const scope = invited ? invitation : view.querySelector(suite ? `#${app}, #${app}-en` : ".hero");
    const box = scope?.getBoundingClientRect();
    if (!box || box.bottom < 0 || box.top > innerHeight) return () => {};
    const named = suite || invited ? [[scope, "field"]] : [];
    for (const [key, selector] of Object.entries(invited ? card : suite ? front : inside)) { const part = scope.querySelector(selector); if (part) named.push([part, key]); }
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
    const app = appOf((event.activation?.entry?.url || clicked).split("#")[0]) || here();
    if (app) event.viewTransition.finished.finally(name(document.body, app));
    try { sessionStorage.from = here() || ""; } catch {}
  });
  addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) return;
    let from = "";
    try { from = sessionStorage.from; } catch {}
    const app = from || here();
    if (!app) return;
    const clear = name(document.body, app);
    event.viewTransition.finished.finally(clear);
  });

  // Visits are counted with GoatCounter: no cookies, and nobody is followed. Everything works the same without it.
  if (location.hostname === "frandavid100.github.io") {
    let before = null;
    try { before = sessionStorage.getItem("referrer"); sessionStorage.removeItem("referrer"); } catch {}
    const outside = (from = document.referrer) => before ?? (from.startsWith(location.origin) ? "" : from);
    window.goatcounter = { referrer: outside };
    const script = document.createElement("script");
    script.async = true;
    script.dataset.goatcounter = "https://frandavid100.goatcounter.com/count";
    script.src = "https://gc.zgo.at/count.js";
    document.head.append(script);
    // Which app is being installed, and on what: install-leaf-linux
    addEventListener("click", (event) => {
      try {
        const href = event.target.closest?.(".band .buttons a, #todas, .get a, .state a, .detail a")?.href || "";
        const store = /9NKRB194FR16/i.test(href) ? "leaf" : /9N2DW8QBRZZL/i.test(href) ? "stem" : /9NGGPZPW4TZ8/i.test(href) ? "petal" : ""; // In the Microsoft Store
        const app = store || /frandavid100[./](leaf|stem|petal)/.exec(href)?.[1];
        const system = store || /windows/i.test(href) ? "windows" : /macos/i.test(href) ? "mac" : /flatpak|UBUNTU|appimage/i.test(href) ? "linux" : "";
        if (app && system) window.goatcounter.count?.({ path: `install-${app}-${system}`, title: `Install ${app} on ${system}`, event: true });
      } catch {} // counting must never get in the way of a download
    }, true);
  }
  addEventListener("DOMContentLoaded", () => {
    // On Windows 10 and 11, straight to the store's own installer; it runs nowhere else
    if (/Windows NT 1\d/.test(navigator.userAgent)) document.querySelectorAll("a[data-installer]").forEach((a) => { a.href = a.dataset.installer; });
    install(); clips(); document.querySelectorAll(".bouquet").forEach(touchable); document.querySelectorAll(".folder").forEach(tease); });
})();

// "Learn more" opens a window inside the page; the Back button closes it
addEventListener("DOMContentLoaded", () => {
  let ours = false;
  // Closes softly: the window fades first, and only then goes away
  const shut = (d) => {
    if (!d.open || d.dataset.closing) return;
    const end = () => { clearTimeout(+d.dataset.closing); delete d.dataset.closing; d.close(); };
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return d.close();
    d.dataset.closing = setTimeout(end, 180);
  };
  const show = (d) => {
    if (d.dataset.closing) { clearTimeout(+d.dataset.closing); delete d.dataset.closing; }
    if (!d.open) d.showModal();
  };
  const sync = () => {
    const target = document.getElementById(location.hash.slice(1));
    const wanted = target?.matches("dialog.detail") ? target : null;
    document.querySelectorAll("dialog.detail[open]").forEach((d) => { if (d !== wanted) shut(d); });
    if (wanted && (!wanted.open || wanted.dataset.closing)) { show(wanted); wanted.scrollTop = 0; }
  };
  document.querySelectorAll("a.more").forEach((a) => a.addEventListener("click", () => { ours = true; }));
  // The Mac download may be blocked at first, so its help comes up by itself
  const mac = document.getElementById("help-mac");
  if (mac) document.querySelector('.get a[href$=".dmg"]')?.addEventListener("click", () => setTimeout(() => {
    const d = mac.closest("dialog");
    show(d);
    mac.scrollIntoView();
  }, 300));
  document.querySelectorAll("dialog.detail").forEach((d) => {
    d.addEventListener("click", (event) => { if (event.target === d) shut(d); });
    d.addEventListener("cancel", (event) => { event.preventDefault(); shut(d); });
    d.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); shut(d); });
    d.addEventListener("close", () => {
      if (location.hash === "#" + d.id) { if (ours) history.back(); else history.replaceState(null, "", location.pathname + location.search); }
      ours = false;
    });
  });
  addEventListener("hashchange", sync); sync();
});
