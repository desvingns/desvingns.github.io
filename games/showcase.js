(() => {
  "use strict";

  const worlds = [...document.querySelectorAll(".world")];
  const browse = document.querySelector("#browse");
  const library = document.querySelector("#library");
  const studio = document.querySelector("#studio");
  const music = document.querySelector("#music");
  const audio = document.querySelector("audio");
  const viewer = document.querySelector("#viewer");
  const video = viewer.querySelector("video");
  const steps = viewer.querySelector(".steps");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let active, clips, current, index;
  let motion = !reduce.matches && !navigator.connection?.saveData;
  let soundtrack = false;

  function icon(button, id) {
    button.querySelector("use").setAttribute("href", "#" + id);
  }

  function menu(open) {
    library.hidden = !open;
    browse.setAttribute("aria-expanded", String(open));
    browse.querySelector(".mobile-menu use").setAttribute("href", open ? "#close" : "#menu");
  }

  browse.setAttribute("aria-label", "Games");
  browse.onclick = () => menu(library.hidden);
  document.addEventListener("click", event => {
    if (!browse.contains(event.target)) menu(false);
  });
  document.addEventListener("focusin", event => {
    if (!event.target.closest("nav")) menu(false);
  });

  function setMusic(enabled) {
    soundtrack = enabled;
    icon(music, enabled ? "sound" : "muted");
    music.setAttribute("aria-pressed", String(enabled));
    music.title = enabled ? "Turn music off" : "Turn music on";
    music.hidden = !active.dataset.music;
    if (music.hidden || !enabled || document.hidden) {
      audio.pause();
      return;
    }
    if (audio.getAttribute("src") !== active.dataset.music) {
      audio.src = active.dataset.music;
    }
    audio.play().catch(error => {
      if (error.name !== "AbortError") setMusic(false);
    });
  }
  audio.volume = .35;
  music.onclick = () => setMusic(!soundtrack);

  // One small silent preview plays at a time. Full clips load only on request.
  const preview = document.createElement("video");
  preview.muted = true;
  preview.playsInline = true;
  preview.setAttribute("aria-hidden", "true");
  preview.addEventListener("playing", () => current?.classList.add("running"));
  preview.addEventListener("ended", () => {
    playPreview(clips[(clips.indexOf(current) + 1) % clips.length]);
  });

  function playPreview(clip) {
    if (!motion || document.hidden || viewer.open || studio.open) {
      preview.pause();
      return;
    }
    if (clip !== current) {
      current?.classList.remove("running");
      current = clip;
      current.prepend(preview);
      preview.src = clip.getAttribute("href").replace(".mp4", "-preview.mp4");
    }
    preview.play().catch(() => { /* A static poster stays usable if autoplay is blocked. */ });
  }

  function setMotion(enabled) {
    motion = enabled;
    document.body.classList.toggle("still", !enabled);
    const button = active.querySelector(".motion");
    const label = enabled ? "Pause animations" : "Play animations";
    button.title = label;
    button.setAttribute("aria-label", label);
    icon(button, enabled ? "pause" : "play");
    playPreview(clips.includes(current) ? current : clips[0]);
  }

  function selectGame(moveFocus = false) {
    const destination = worlds.find(a => "#" + a.id === location.hash) || worlds[0];
    if (destination === active) return;
    if (viewer.open) viewer.close();
    active = destination;
    active.append(dust);
    for (const world of worlds) world.hidden = world !== active;
    for (const link of library.querySelectorAll("a")) {
      if (link.hash === "#" + active.id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    clips = [...active.querySelectorAll(".clip")];
    const beta = active.querySelector(".beta");
    document.title = active.getAttribute("aria-label") + (beta ? " · " + beta.textContent : "") + " — Root Cause Games";
    setMotion(motion);
    setMusic(soundtrack);
    if (moveFocus) active.querySelector("h2").focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  function switchGame(direction) {
    const target = (worlds.indexOf(active) + direction + worlds.length) % worlds.length;
    location.hash = worlds[target].id;
  }
  window.addEventListener("hashchange", () => selectGame(true));
  library.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => { if (link.hasAttribute("aria-current")) browse.focus(); });
  });

  function showClip(n) {
    index = (n + clips.length) % clips.length;
    const clip = clips[index];
    viewer.classList.toggle("portrait", active.classList.contains("bastion"));
    video.setAttribute("aria-label", clip.querySelector("img").alt);
    video.src = clip.href;
    if (!viewer.open) {
      preview.pause();
      document.querySelector("#viewer-title").textContent = active.getAttribute("aria-label");
      steps.replaceChildren(...clips.map((item, i) => {
        const button = document.createElement("button");
        button.setAttribute("aria-label", item.getAttribute("aria-label"));
        button.onclick = () => showClip(i);
        return button;
      }));
      viewer.showModal();
    }
    [...steps.children].forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    video.play().catch(() => { /* Native playback controls remain available. */ });
  }

  viewer.querySelector(".previous").onclick = () => showClip(index - 1);
  viewer.querySelector(".following").onclick = () => showClip(index + 1);
  video.onended = () => { if (index + 1 < clips.length) showClip(index + 1); };
  viewer.addEventListener("close", () => {
    video.pause();
    video.removeAttribute("src");
    video.load();
  });
  document.querySelectorAll(".studio-link").forEach(button => {
    button.onclick = () => {
      menu(false);
      preview.pause();
      studio.showModal();
    };
  });
  for (const dialog of [viewer, studio]) {
    dialog.querySelector(".close").onclick = () => dialog.close();
    dialog.addEventListener("click", event => {
      if (event.target === dialog.querySelector(".screen")) dialog.close();
      if (event.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (event.clientY < box.top || event.clientY > box.bottom ||
            event.clientX < box.left || event.clientX > box.right) dialog.close();
      }
    });
    dialog.addEventListener("close", () => {
      if (dialog === studio && !document.querySelector("nav > .studio-link").offsetWidth) browse.focus();
      setMotion(motion);
    });
  }
  for (const world of worlds) {
    world.querySelector(".motion").onclick = () => setMotion(!motion);
    world.querySelectorAll(".clip").forEach((clip, i) => {
      clip.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showClip(i);
      });
      clip.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse") playPreview(clip);
      });
      clip.addEventListener("focus", () => playPreview(clip));
    });
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !library.hidden) {
      menu(false);
      browse.focus();
    }
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.repeat ||
        !library.hidden || studio.open || event.target === video) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (viewer.open) showClip(index + (event.key === "ArrowLeft" ? -1 : 1));
      else switchGame(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  let start;
  document.addEventListener("touchstart", event => {
    start = event.touches.length === 1 && !event.target.closest("nav, #studio, video")
      ? event.touches[0] : null;
  }, {passive: true});
  document.addEventListener("touchend", event => {
    if (!start || event.touches.length || !library.hidden || studio.open) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.7) return;
    if (viewer.open) showClip(index + (dx > 0 ? -1 : 1));
    else switchGame(dx > 0 ? -1 : 1);
  }, {passive: true});
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) video.pause();
    setMotion(motion);
    setMusic(soundtrack);
  });
  reduce.addEventListener("change", event => setMotion(!event.matches));

  const dust = document.querySelector(".sparks");
  for (let i = 0; i < 54; i++) {
    const spark = document.createElement("i");
    spark.style.cssText = `left:${(i * 31.51) % 100}%;top:${(i * 62.36) % 100}%;` +
      `width:${1 + i % 3}px;animation-duration:${7 + i % 9}s;animation-delay:-${i * 1.17}s`;
    dust.append(spark);
  }
  selectGame();
  document.body.classList.add("ready");
})();
