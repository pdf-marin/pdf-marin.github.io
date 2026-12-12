/* Optional, local-only enhancements for the three public landing pages. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.tide-scenery');
  if (!hero) return;

  const pup = document.querySelector('.tide-pup');
  if (pup) {
    const status = pup.parentElement.querySelector('.pup-live');
    const garment = pup.querySelector('.tide-outfit');
    const tag = pup.querySelector('.pup-tag');
    const en = document.documentElement.lang === 'en';
    const labels = en
      ? ['Orange scarf','New Year','Valentine’s Day','Mimosa','Cherry blossom','Children’s Day','Rainy day','Star festival','By the sea','Moon viewing','Halloween','Maple leaves','Christmas']
      : ['いつものスカーフ','お正月','バレンタイン','ミモザ','桜日和','こどもの日','雨の日','七夕','海の日','お月見','ハロウィン','もみじ','クリスマス'];
    const sprite = new Image();
    let ready = false, current = -1, busy = false, bounce;
    reduce.addEventListener?.('change', () => { if (reduce.matches) bounce?.cancel(); });
    pup.hidden = false;
    const load = () => {
      if (!sprite.getAttribute('src')) sprite.src = pup.dataset.wardrobe;
    };
    pup.addEventListener('pointerenter',load);
    pup.addEventListener('focus',load);
    pup.addEventListener('click',async () => {
      if (busy) return;
      if (!ready) {
        busy = true;
        try {
          load();
          await sprite.decode();
          ready = true;
        } catch {
          sprite.removeAttribute('src');
          status.textContent = en ? 'Could not load the outfits. Try again.' : '衣装を読み込めませんでした。もう一度お試しください。';
          return;
        } finally { busy = false; }
      }
      current = current < 0 ? new Date().getMonth()+1 : (current+1)%13;
      garment.style.backgroundImage = current ? 'url("'+pup.dataset.wardrobe+'")' : 'none';
      garment.style.backgroundPosition = '0 '+((current-1)*100/11)+'%';
      status.textContent = labels[current];
      tag.textContent = labels[current];
      if (reduce.matches || !pup.animate) return;
      bounce?.cancel();
      bounce = pup.animate([
        {transform:'translateY(0)'},
        {transform:'translateY(-7px) rotate(-2deg)',offset:.37},
        {transform:'translateY(1px)',offset:.78},
        {transform:'translateY(0)'}
      ],{duration:410,easing:'cubic-bezier(.26,.78,.4,1)'});
    });
  }

  // No initial opacity lock: late JS, bfcache, anchor jumps and keyboard focus
  // always leave content visible. Animate individual blocks once, in view.
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const entries = document.querySelectorAll('main .section-head,main .feature-card,main .excel-images,main .direction-card,main .story-visual,main .feedback-intro,main .language-grid,main .hero-support-card,.site-footer .tide-project');
  const active = new Set();
  const observer = new IntersectionObserver(records => {
    let order = 0;
    for (const {target,isIntersecting,boundingClientRect:r} of records) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (reduce.matches || r.top < 84 || target.matches(':focus-within') || (location.hash && target.closest('[id]')?.id === location.hash.slice(1))) continue;
      const anim = target.animate([{opacity:.58,translate:'0 14px'},{opacity:1,translate:'0 0'}],
        {duration:520,delay:Math.min(order++,3)*60,fill:'backwards',easing:'cubic-bezier(.18,.78,.22,1)'});
      active.add(anim);
      anim.onfinish = anim.oncancel = () => active.delete(anim);
    }
  },{rootMargin:'0px 0px 0px 0px',threshold:.04});
  entries.forEach(t => observer.observe(t));
  const finish=()=>active.forEach(a=>a.finish());
  document.addEventListener('focusin',finish);
  reduce.addEventListener?.('change',finish);
})();
