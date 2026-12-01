// Keep each full-size image link usable without the viewer.
(() => {
  'use strict';
  const links = [...document.querySelectorAll('a[data-inspect-image]')];
  const dialog = document.createElement('dialog');
  if (!links.length || typeof dialog.showModal !== 'function') return;

  const ja = document.documentElement.lang.startsWith('ja');
  const labels = ja ? {
    close: '閉じる', previous: '前の画像', next: '次の画像', original: '元の画像を開く',
    zoom: '細部を拡大', fit: '全体を表示', failed: '画像を読み込めませんでした。'
  } : {
    close: 'Close', previous: 'Previous image', next: 'Next image', original: 'Open original image',
    zoom: 'Zoom in', fit: 'Fit to screen', failed: 'This image could not be loaded.'
  };
  dialog.className = 'image-viewer';
  dialog.id = 'image-viewer';
  dialog.setAttribute('aria-labelledby', 'image-viewer-title');
  dialog.innerHTML = `
    <header class="iv-head">
      <div class="iv-heading" aria-live="polite" aria-atomic="true">
        <span class="iv-count"></span><h2 id="image-viewer-title"></h2>
      </div>
      <button type="button" class="iv-close" autofocus aria-label="${labels.close}">×</button>
    </header>
    <div class="iv-stage" tabindex="0" role="group" aria-labelledby="image-viewer-title">
      <div class="iv-surface"><img alt="" draggable="false"><p role="status" hidden></p></div>
    </div>
    <footer class="iv-tools">
      <div class="iv-pages">
        <button type="button" class="iv-prev" aria-label="${labels.previous}">‹</button>
        <button type="button" class="iv-next" aria-label="${labels.next}">›</button>
      </div>
      <button type="button" class="iv-zoom"></button>
      <a class="iv-original" target="_blank" rel="noopener">${labels.original}</a>
    </footer>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const stage = find('.iv-stage');
  const image = find('img');
  const zoom = find('.iv-zoom');
  const pages = find('.iv-pages');
  const previous = find('.iv-prev');
  const next = find('.iv-next');
  const original = find('.iv-original');
  const status = find('[role="status"]');
  const close = find('.iv-close');
  let active;
  let group = [];
  let closingViaBack = false;

  function resetZoom() {
    stage.classList.remove('is-zoomed');
    zoom.textContent = labels.zoom;
    stage.scrollTo(0, 0);
  }

  function toggleZoom(event) {
    if (zoom.disabled) return;
    if (stage.classList.contains('is-zoomed')) return resetZoom();
    const rect = image.getBoundingClientRect();
    const point = event.currentTarget === image && event.detail > 0;
    const x = point ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = point ? (event.clientY - rect.top) / rect.height : 0.5;
    const width = Math.max(image.naturalWidth, Math.round(rect.width * 1.75));
    stage.style.setProperty('--iv-zoom-width', width + 'px');
    stage.classList.add('is-zoomed');
    zoom.textContent = labels.fit;
    stage.scrollTo(image.offsetLeft + x * image.offsetWidth - stage.clientWidth / 2,
                   image.offsetTop + y * image.offsetHeight - stage.clientHeight / 2);
  }

  function show(link) {
    active = link;
    const gallery = link.closest('.excel-images');
    group = gallery ? links.filter(item => gallery.contains(item)) : [link];
    const index = group.indexOf(link);
    const thumbnail = link.querySelector('img');
    const title = link.dataset.inspectTitle || thumbnail.alt;
    find('#image-viewer-title').textContent = title;
    find('.iv-count').textContent = group.length > 1 ? (index + 1) + ' / ' + group.length : '';
    pages.hidden = group.length === 1;
    original.href = link.href;
    image.alt = thumbnail.alt;
    status.hidden = true;
    image.hidden = false;
    resetZoom();
    image.src = link.href;
    zoom.disabled = !image.complete || !image.naturalWidth;
    if (!dialog.open) {
      dialog.showModal();
      document.documentElement.classList.add('iv-open');
      close.focus({preventScroll: true});
    }
  }

  function restoreTrigger() {
    document.documentElement.classList.remove('iv-open');
    if (!active) return;
    const panel = active.closest('figure');
    if (panel?.hidden) {
      document.getElementById(panel.getAttribute('aria-labelledby'))?.click();
    }
    active.focus({preventScroll: true});
    const rect = active.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) active.scrollIntoView({block: 'nearest', behavior: 'instant'});
  }

  function dismiss() {
    if (closingViaBack) return;
    if (history.state?.marinImage === active?.pathname) {
      closingViaBack = true;
      history.back();
    } else {
      dialog.close();
    }
  }

  function move(delta) {
    const index = (group.indexOf(active) + delta + group.length) % group.length;
    show(group[index]);
    if (history.state?.marinImage) {
      try { history.replaceState({...history.state, marinImage: active.pathname}, ''); } catch { /* Viewer still works. */ }
    }
  }

  links.forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', dialog.id);
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      show(link);
      try { history.pushState({...history.state, marinImage: link.pathname}, ''); } catch { /* Close directly when history is unavailable. */ }
    });
  });
  image.addEventListener('load', () => { zoom.disabled = false; });
  image.addEventListener('error', () => {
    zoom.disabled = true;
    image.hidden = true;
    status.textContent = labels.failed;
    status.hidden = false;
  });
  close.addEventListener('click', dismiss);
  zoom.addEventListener('click', toggleZoom);
  image.addEventListener('click', toggleZoom);
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => { if (!dialog.open) restoreTrigger(); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss();
  });
  dialog.addEventListener('keydown', event => {
    if (group.length < 2 || stage.classList.contains('is-zoomed') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  function syncHistory() {
    closingViaBack = false;
    const link = links.find(item => item.pathname === history.state?.marinImage);
    if (link) show(link);
    else if (dialog.open) dialog.close();
  }
  window.addEventListener('popstate', syncHistory);
  if (history.state?.marinImage) syncHistory();
})();
