/* Small, dependency-free enhancements. Content remains usable without JavaScript. */
(() => {
  "use strict";
  if (window.__kdUiReady) return;
  window.__kdUiReady = true;

  let viewer;
  let previousFocus;
  let gallery = [];
  let photoIndex = 0;

  function createViewer() {
    const dialog = document.createElement('dialog');
    dialog.className = 'kd-image-dialog';
    dialog.setAttribute('aria-labelledby', 'kd-image-viewer-title');
    dialog.innerHTML = `
      <div class="kd-image-dialog__bar">
        <p class="kd-image-dialog__title" id="kd-image-viewer-title"></p>
        <button type="button" class="kd-image-dialog__close" aria-label="关闭图片预览" autofocus>关闭</button>
      </div>
      <div class="kd-image-viewport"><img class="kd-image-dialog__image" alt=""></div>
      <div class="kd-image-tools">
        <button type="button" data-prev aria-label="上一张图片">←</button>
        <span aria-live="polite" aria-atomic="true"></span>
        <button type="button" data-next aria-label="下一张图片">→</button>
        <button type="button" data-zoom>放大</button>
      </div>`;
    const stage = dialog.querySelector('.kd-image-viewport');
    stage.tabIndex = 0;
    stage.setAttribute('aria-label', '图片，可在放大后滚动查看');
    const image = stage.querySelector('img');
    const title = dialog.querySelector('.kd-image-dialog__title');
    const count = dialog.querySelector('[aria-live]');
    const prev = dialog.querySelector('[data-prev]');
    const next = dialog.querySelector('[data-next]');
    const zoom = dialog.querySelector('[data-zoom]');

    function fit() {
      stage.removeAttribute('data-zoomed');
      image.style.width = '';
      zoom.textContent = '放大';
      stage.scrollTo(0, 0);
    }
    function toggleZoom(event) {
      if (stage.hasAttribute('data-zoomed')) return fit();
      const rect = image.getBoundingClientRect();
      if (!rect.width) return;
      const point = event.target === image;
      const x = point ? (event.clientX - rect.left) / rect.width : .5;
      const y = point ? (event.clientY - rect.top) / rect.height : .5;
      image.style.width = Math.round(rect.width * 2.5) + 'px';
      stage.dataset.zoomed = 'true';
      zoom.textContent = '适应';
      stage.scrollTo(image.offsetWidth * x - stage.clientWidth / 2,
                     image.offsetHeight * y - stage.clientHeight / 2);
    }
    function show(index) {
      if (index < 0 || index >= gallery.length) return;
      photoIndex = index;
      const source = gallery[index];
      fit();
      const filename = /\.(?:png|jpe?g|webp)$/i.test(source.alt);
      title.textContent = !source.alt || filename ? '图片预览' : source.alt;
      title.title = source.alt;
      image.alt = source.alt;
      zoom.disabled = true;
      image.src = source.currentSrc || source.src;
      if (image.complete && image.naturalWidth) zoom.disabled = false;
      count.textContent = (index + 1) + ' / ' + gallery.length;
      prev.hidden = next.hidden = count.hidden = gallery.length === 1;
      prev.disabled = index === 0;
      next.disabled = index === gallery.length - 1;
    }
    image.addEventListener('error', () => {
      if (!dialog.open || !image.hasAttribute('src')) return;
      title.textContent = '图片暂时无法加载';
      zoom.disabled = true;
    });
    image.addEventListener('load', () => { zoom.disabled = false; });
    prev.onclick = () => show(photoIndex - 1);
    next.onclick = () => show(photoIndex + 1);
    image.onclick = zoom.onclick = toggleZoom;
    dialog.querySelector('.kd-image-dialog__close').onclick = () => dialog.close();
    dialog.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      if (stage.hasAttribute('data-zoomed')) stage.scrollBy(event.key === 'ArrowLeft' ? -100 : 100, 0);
      else show(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
    });
    let start;
    stage.addEventListener('touchstart', event => {
      start = event.touches.length === 1 && !stage.hasAttribute('data-zoomed') ? event.touches[0] : null;
    }, {passive: true});
    stage.addEventListener('touchcancel', () => { start = null; });
    stage.addEventListener('touchend', event => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > Math.max(48, 2 * Math.abs(dy))) show(photoIndex + (dx < 0 ? 1 : -1));
    }, {passive: true});
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      image.removeAttribute('src');
      gallery = [];
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll: true});
    });
    document.body.append(dialog);
    return { dialog, show };
  }

  function prepareImage(image) {
    if (image.dataset.kdZoom || image.closest("a, button, .kd-home, .no-zoom, summary, .kd-profile-heading") || image.matches(".twemoji, .emojione, .gemoji, [data-no-zoom]")) return;
    // Sized screenshots can join the gallery before lazy loading starts.
    const width = Number(image.getAttribute("width"));
    const height = Number(image.getAttribute("height"));
    if (!image.complete && !(width && height)) {
      if (!image.dataset.kdZoomPending) {
        image.dataset.kdZoomPending = "true";
        image.addEventListener("load", () => prepareImage(image), { once: true });
      }
      return;
    }
    if (Math.max(image.naturalWidth || width, image.naturalHeight || height) < 240) return;
    image.dataset.kdZoom = "true";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "kd-image-trigger";
    trigger.setAttribute("aria-label", image.alt ? `放大图片：${image.alt}` : "放大图片");
    trigger.setAttribute("aria-haspopup", "dialog");
    image.before(trigger);
    trigger.append(image);
    trigger.addEventListener("click", () => {
      viewer ||= createViewer();
      previousFocus = trigger;
      gallery = [...trigger.closest('.md-content').querySelectorAll('.kd-image-trigger img')];
      viewer.show(gallery.indexOf(image));
      viewer.dialog.showModal();
    });
  }

  function prepareFilm() {
    const video = document.querySelector('#kd-club-film');
    const play = document.querySelector('.kd-film__play');
    const error = document.querySelector('.kd-film__error');
    const label = play?.querySelector('.kd-film__play-label');
    if (!video || !play || !label || !error || video.dataset.kdReady) return;
    video.dataset.kdReady = 'true';
    // Keep a clean cover before playback; native controls return on interaction.
    video.controls = false;
    play.hidden = false;
    let retry = false;
    const failed = () => {
      retry = true;
      video.controls = false;
      error.hidden = false;
      play.hidden = false;
      label.textContent = '重试播放';
      play.setAttribute('aria-label', '重试播放科电俱乐部宣传片');
    };
    play.addEventListener('click', async () => {
      error.hidden = true;
      play.hidden = true;
      video.controls = true;
      try {
        if (retry) video.load();
        await video.play();
        video.focus({preventScroll: true});
      } catch (_) { failed(); }
    });
    video.addEventListener('playing', () => {
      retry = false;
      play.hidden = true;
      error.hidden = true;
      label.textContent = '播放宣传片';
      play.setAttribute('aria-label', '播放科电俱乐部宣传片');
    });
    video.addEventListener('ended', () => { play.hidden = false; });
    video.addEventListener('error', failed);
  }

  function prepareArticleImage(image) {
    if (image.closest('.kd-home') || image.matches('.twemoji, .emojione, .gemoji')) return;
    if (!image.dataset.kdFallback) {
      image.dataset.kdFallback = 'true';
      const failed = () => {
        const message = document.createElement('span');
        message.className = 'kd-image-fallback';
        message.textContent = image.alt ? `图片加载失败：${image.alt}。请刷新重试。` : '图片加载失败，请刷新重试。';
        const target = image.closest('.kd-image-trigger') || image.closest('picture') || image;
        target.replaceWith(message);
      };
      image.addEventListener('error', failed, { once: true });
      if (image.complete && !image.naturalWidth && (image.currentSrc || image.getAttribute('src'))) {
        failed();
        return;
      }
    }
    if ('HTMLDialogElement' in window) prepareImage(image);
  }

  function prepareErrorSearch() {
    const button = document.querySelector('.kd-error-page__search');
    const toggle = document.getElementById('__search');
    const input = document.querySelector('.md-search__input');
    if (!button || !toggle || !input || !button.hidden) return;
    button.hidden = false;
    button.addEventListener('click', () => {
      if (!toggle.checked) toggle.click();
      input.focus();
    });
  }

  let backgroundCleanup;
  function prepareBackground() {
    if (backgroundCleanup) backgroundCleanup();
    const video = document.querySelector('.kd-day-background video');
    const toggle = document.querySelector('.kd-background-toggle');
    if (!video || !toggle) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = matchMedia('(max-width: 44.984375em)');
    const connection = navigator.connection;
    // Keep the decorative video off the initial loading path.
    const showState = playing => {
      toggle.dataset.playing = String(playing);
      toggle.title = playing ? '暂停背景' : '播放背景';
      toggle.setAttribute('aria-label', toggle.title);
      toggle.querySelector('.kd-background-label').textContent = toggle.title;
    };
    let autoplayReady = false;
    let autoplayTimer;
    let playRequested = false;
    let pausedByUser = false;
    try { pausedByUser = sessionStorage.getItem('kd-background-paused') === 'true'; } catch (_) {}
    let generation = 0;
    const sync = async () => {
      const current = ++generation;
      const light = document.body.getAttribute('data-md-color-scheme') === 'default';
      const source = light ? video.dataset.src : video.dataset.darkSrc;
      video.defaultPlaybackRate = light ? 0.5 : 1;
      video.playbackRate = video.defaultPlaybackRate;
      toggle.hidden = false;
      if (light) video.poster = video.dataset.lightPoster;
      else video.removeAttribute('poster');
      if (video.getAttribute('src') && video.getAttribute('src') !== source) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      const slowConnection = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
      if (document.hidden || pausedByUser || (!playRequested && (!autoplayReady || reduced.matches || mobile.matches || slowConnection))) {
        video.pause();
        showState(false);
        return;
      }
      if (!video.getAttribute('src')) video.src = source;
      video.muted = true;
      try {
        await video.play();
        if (current === generation) showState(true);
      } catch (_) {
        if (current === generation) showState(false);
      }
    };
    const clicked = () => {
      pausedByUser = !video.paused;
      playRequested = !pausedByUser;
      try { sessionStorage.setItem('kd-background-paused', String(pausedByUser)); } catch (_) {}
      sync();
    };
    const preferenceChanged = () => { playRequested = false; sync(); };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-md-color-scheme'] });
    toggle.addEventListener('click', clicked);
    reduced.addEventListener('change', preferenceChanged);
    mobile.addEventListener('change', preferenceChanged);
    connection?.addEventListener('change', preferenceChanged);
    document.addEventListener('visibilitychange', sync);
    const scheduleAutoplay = () => {
      autoplayTimer = setTimeout(() => {
        autoplayReady = true;
        sync();
      }, 2000);
    };
    if (document.readyState === 'complete') scheduleAutoplay();
    else window.addEventListener('load', scheduleAutoplay, {once: true});
    backgroundCleanup = () => {
      clearTimeout(autoplayTimer);
      window.removeEventListener('load', scheduleAutoplay);
      generation++;
      video.pause();
      observer.disconnect();
      toggle.removeEventListener('click', clicked);
      reduced.removeEventListener('change', preferenceChanged);
      mobile.removeEventListener('change', preferenceChanged);
      connection?.removeEventListener('change', preferenceChanged);
      document.removeEventListener('visibilitychange', sync);
      backgroundCleanup = null;
    };
    sync();
  }

  let carouselRoot;
  let carouselCleanup;
  function prepareCarousel() {
    const root = document.querySelector('.kd-vela');
    if (root === carouselRoot) return;
    carouselCleanup?.();
    if (!root) return;
    carouselRoot = root;
    const phrases = [...root.querySelectorAll('.kd-vela__phrase')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const hero = root.querySelector('.kd-vela__hero');
    let inView = true;
    let index = 0, timer;
    const show = value => {
      index = value;
      root.dataset.scene = String(index);
      phrases.forEach((phrase, i) => phrase.classList.toggle('is-current', i === index));
    };
    const sync = () => {
      clearInterval(timer);
      const paused = document.hidden || !inView || reduced.matches;
      root.dataset.photoPaused = String(paused);
      if (!paused && phrases.length > 1) {
        timer = setInterval(() => show((index + 1) % phrases.length), 4000);
      }
    };
    const observer = typeof IntersectionObserver === 'function' && hero
      ? new IntersectionObserver(([entry]) => {
          const visible = entry.isIntersecting;
          if (inView !== visible) {
            inView = visible;
            sync();
          }
        })
      : null;
    observer?.observe(hero);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    carouselCleanup = () => {
      clearInterval(timer);
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      observer?.disconnect();
      carouselRoot = null;
      carouselCleanup = null;
    };
    sync();
  }

  function prepareMobileToc() {
    const button = document.querySelector(".kd-mobile-toc-open");
    const dialog = document.querySelector(".kd-mobile-toc");
    if (!button?.hidden || typeof dialog?.showModal !== "function") return;

    const sections = [...dialog.querySelectorAll('a[href^="#"]')]
      .map(link => ({ link, heading: document.getElementById(link.getAttribute("href").slice(1)) }))
      .filter(section => section.heading);
    if (!sections.length) return;

    button.hidden = false;
    button.addEventListener("click", () => {
      const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const readingLine = scrollPadding + 26;
      let current;
      for (const { link, heading } of sections) {
        link.removeAttribute("aria-current");
        if (heading.getBoundingClientRect().top <= readingLine) current = link;
      }
      current?.setAttribute("aria-current", "location");
      dialog.showModal();
      current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    dialog.addEventListener("click", (event) => {
      // Closing the sheet lets the original link update the URL and scroll normally.
      if (event.target.closest('a[href^="#"]') &&
          !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        dialog.close();
      } else if (event.target === dialog && event.clientY < dialog.getBoundingClientRect().top) {
        dialog.close();
      }
    });
  }

  function prepareProjectMedia() {
    document.querySelectorAll('.kd-project-video').forEach(video => {
      if (video.dataset.kdMediaReady) return;
      const message = video.parentElement.querySelector('.kd-project-video-error');
      if (!message) return;
      video.dataset.kdMediaReady = 'true';
      const sync = () => { message.hidden = !video.error; };
      video.addEventListener('error', sync);
      video.addEventListener('loadstart', sync);
      video.addEventListener('playing', () => { message.hidden = true; });
      sync();
    });
  }

  // Measure through the last paragraph, excluding the variable-height comment frame.
  let progressCleanup;
  function prepareReadingProgress() {
    progressCleanup?.();
    const article = document.querySelector('.md-content__inner');
    const header = document.querySelector('.md-header');
    if (!header || !article?.querySelector('.kd-author-byline, .kd-letter') || !window.ResizeObserver) return;
    const end = article.querySelector('[data-kd-comments]');
    const bar = document.createElement('div');
    bar.className = 'kd-reading-progress';
    bar.setAttribute('aria-hidden', 'true');
    header.append(bar);
    let range, frame;
    const draw = () => {
      frame = 0;
      if (!bar.hidden) bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / range)) + ')';
    };
    const measure = () => {
      const bottom = end ? end.getBoundingClientRect().top : article.getBoundingClientRect().bottom;
      range = bottom + scrollY - innerHeight;
      bar.hidden = range < innerHeight * .5;
      cancelAnimationFrame(frame);
      draw();
    };
    const scroll = () => { if (!frame && !bar.hidden) frame = requestAnimationFrame(draw); };
    const observer = new ResizeObserver(measure);
    observer.observe(article);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', scroll, {passive: true});
    measure();
    progressCleanup = () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', scroll);
      bar.remove();
      progressCleanup = null;
    };
  }

  function enhancePage() {
    prepareReadingProgress();
    prepareProjectMedia();
    window.kdMotion?.prepare();
    const palette = document.querySelector('.md-header__option');
    document.querySelectorAll('.md-container .kd-reading-tool').forEach(tool => {
      if (palette) palette.before(tool);
    });
    prepareMobileToc();
    prepareCarousel();
    prepareBackground();
    prepareFilm();
    prepareErrorSearch();
    document.querySelectorAll(".md-content .md-typeset img").forEach(prepareArticleImage);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", enhancePage, { once: true });
  else enhancePage();
  // Material emits on its initial page and after optional instant navigation.
  if (typeof document$ !== "undefined") document$.subscribe(() => {
    if (viewer?.dialog.open) viewer.dialog.close();
    enhancePage();
  });
})();
