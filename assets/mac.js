(() => {
  const button = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');
  if (!button || !nav) return;
  document.documentElement.classList.add('js');
  const header = document.querySelector('.site-header');
  const measureHeader = () => {
    if (header) document.documentElement.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`);
  };
  measureHeader();
  if ('ResizeObserver' in window && header) new ResizeObserver(measureHeader).observe(header);
  else window.addEventListener('resize', measureHeader);
  button.hidden = false;
  const setOpen = open => {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    nav.classList.toggle('is-open', open);
  };
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  button.addEventListener('click', () => setOpen(!isOpen()));
  nav.addEventListener('click', event => {
    if (isOpen() && event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      button.focus();
    }
  });
  const closeOutside = event => {
    if (isOpen() && !button.contains(event.target) && !nav.contains(event.target)) setOpen(false);
  };
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('click', closeOutside);
  const wide = window.matchMedia('(min-width: 761px)');
  wide.addEventListener('change', event => {
    const focused = document.activeElement;
    setOpen(false);
    if (!event.matches && nav.contains(focused)) button.focus({preventScroll: true});
    if (event.matches && focused === button) nav.querySelector('a')?.focus({preventScroll: true});
  });
})();

// The three original-image links remain available without the enhanced gallery.
(() => {
  const gallery = document.querySelector('.gallery');
  if (!gallery) return;
  const tablist = gallery.querySelector('.gallery-tabs');
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const openers = panels.map(panel => panel.querySelector('.preview-open'));
  const galleryTitle = document.getElementById('gallery-title');
  const defaultPlatform = galleryTitle.textContent;
  let selected = 0;

  const select = index => {
    selected = (index + tabs.length) % tabs.length;
    galleryTitle.textContent = panels[selected].dataset.platform || defaultPlatform;
    tabs.forEach((tab, i) => {
      const active = selected === i;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
    });
  };
  tabs.forEach((tab, index) => {
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = index - 1; break;
        case 'ArrowRight': next = index + 1; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(next);
      tabs[selected].focus();
    });
  });
  select(0);
  tablist.hidden = false;
  gallery.classList.add('is-ready');

  const dialog = document.getElementById('screen-detail');
  if (typeof dialog?.showModal !== 'function') return;
  const stage = dialog.querySelector('.screen-stage');
  const original = stage.querySelector('img');
  const originalLink = dialog.querySelector('.screen-original');
  const zoom = dialog.querySelector('.screen-zoom');
  const hint = dialog.querySelector('.screen-hint');
  const title = document.getElementById('screen-title');
  const count = dialog.querySelector('.screen-count');
  const screenPlatform = dialog.querySelector('.screen-platform');
  const route = '#screen-detail';
  let pushedEntry = false;
  let awaitingBack = false;
  let returnToPreview = false;

  const setZoom = expanded => {
    stage.classList.toggle('is-zoomed', expanded);
    zoom.setAttribute('aria-pressed', String(expanded));
    zoom.textContent = expanded ? '全体を表示' : '画像を拡大';
    if (!zoom.disabled) hint.textContent = '「' + title.textContent + '」' + (expanded ? 'を拡大しています。スクロールして細部を確認できます。' : 'の画像全体を表示しています。');
    stage.scrollTop = stage.scrollLeft = 0;
  };
  function updateScreenStatus() {
    if (!original.complete || original.src !== openers[selected].href) return;
    const failed = !original.naturalWidth;
    zoom.disabled = failed;
    original.hidden = failed;
    if (failed) {
      hint.textContent = '画像を読み込めませんでした。別の画像を選ぶか、「元の画像」をお試しください。';
    } else {
      setZoom(stage.classList.contains('is-zoomed'));
    }
  }
  original.addEventListener('load', updateScreenStatus);
  original.addEventListener('error', updateScreenStatus);
  const loadScreen = index => {
    select(index);
    const opener = openers[selected];
    const thumbnail = opener.querySelector('img');
    zoom.disabled = true;
    original.hidden = true;
    hint.textContent = '画像を読み込んでいます…';
    original.alt = thumbnail.alt;
    stage.style.setProperty('--image-width', thumbnail.getAttribute('width') + 'px');
    originalLink.href = opener.href;
    title.textContent = tabs[selected].textContent.trim();
    screenPlatform.textContent = galleryTitle.textContent;
    count.textContent = (selected + 1) + ' / ' + tabs.length;
    setZoom(false);
    original.src = opener.href;
    if (original.complete && original.naturalWidth) updateScreenStatus();
  };
  const show = index => {
    if (dialog.open || awaitingBack) return;
    loadScreen(index);
    dialog.showModal();
    document.documentElement.classList.add('preview-is-open');
  };
  const changeScreen = delta => {
    loadScreen(selected + delta);
    if (location.hash !== route) return;
    try { history.replaceState({ ...history.state, macGalleryIndex: selected }, '', route); } catch { /* Image controls also work without history access. */ }
  };
  const closePreview = () => {
    if (awaitingBack) return;
    if (pushedEntry && history.state?.pdfMarinScreen === true && location.hash === route) {
      awaitingBack = true;
      history.back();
      return;
    }
    if (location.hash === route) {
      const state = { ...history.state };
      delete state.pdfMarinScreen;
      delete state.macGalleryIndex;
      try { history.replaceState(state, '', '#preview'); } catch { /* Still close the overlay. */ }
      returnToPreview = true;
    }
    dialog.close();
  };
  openers.forEach((opener, index) => {
    const platform = panels[index].dataset.platform || defaultPlatform;
    opener.setAttribute('aria-label', platform + '「' + tabs[index].textContent.trim() + '」を拡大');
    opener.setAttribute('aria-haspopup', 'dialog');
    opener.setAttribute('aria-controls', dialog.id);
    opener.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog.open || awaitingBack) return;
      show(index);
      try {
        history.pushState({ ...history.state, pdfMarinScreen: true, macGalleryIndex: index }, '', route);
        pushedEntry = true;
      } catch { pushedEntry = false; }
    });
  });
  dialog.querySelector('.screen-prev').addEventListener('click', () => changeScreen(-1));
  dialog.querySelector('.screen-next').addEventListener('click', () => changeScreen(1));
  zoom.addEventListener('click', () => setZoom(zoom.getAttribute('aria-pressed') !== 'true'));
  dialog.querySelector('.screen-close').addEventListener('click', closePreview);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closePreview();
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) closePreview(); });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || stage.classList.contains('is-zoomed')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    changeScreen(event.key === 'ArrowLeft' ? -1 : 1);
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('preview-is-open');
    openers[selected].focus({ preventScroll: true });
    if (returnToPreview) {
      gallery.scrollIntoView({ block: 'start' });
      returnToPreview = false;
    }
  });
  const routeIndex = () => {
    const index = history.state?.macGalleryIndex;
    return Number.isInteger(index) && index >= 0 && index < tabs.length ? index : 0;
  };
  if (location.hash === route) show(routeIndex());
  window.addEventListener('popstate', () => {
    awaitingBack = false;
    pushedEntry = history.state?.pdfMarinScreen === true && location.hash === route;
    if (location.hash === route) show(routeIndex());
    else if (dialog.open) dialog.close();
  });
})();
