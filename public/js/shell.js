/* App shell: icons in the menus, the mobile drawer, the loading veil. */
(function () {
  document.querySelectorAll('.side nav a[data-i], .tabbar a[data-i]').forEach(a => a.insertAdjacentHTML('afterbegin', Art.icon(a.dataset.i)));
  ['logo', 'logo2'].forEach(i => { const e = document.getElementById(i); if (e) e.innerHTML = Art.icon('mic', 18); });
  const side = document.getElementById('side'), scrim = document.getElementById('scrim'), menu = document.getElementById('menu');
  menu.innerHTML = Art.icon('menu', 22);
  const set = on => { side.classList.toggle('open', on); scrim.classList.toggle('on', on); menu.setAttribute('aria-expanded', on); };
  menu.onclick = () => set(!side.classList.contains('open'));
  scrim.onclick = () => set(false);
  window.addEventListener('hashchange', () => set(false));
  function roleNav() {
    let link = side.querySelector('[data-management-link]');
    const allowed = window.Cloud && ['owner', 'teacher'].includes(Cloud.role);
    if (allowed && !link) {
      link = document.createElement('a'); link.href = '#/management'; link.dataset.managementLink = 'true'; link.dataset.i = 'grid';
      link.insertAdjacentHTML('afterbegin', Art.icon('grid')); link.append(document.createTextNode(Cloud.role === 'owner' ? 'Owner dashboard' : 'Teacher dashboard'));
      const me = side.querySelector('.me'); side.querySelector('nav').insertBefore(link, me || null);
    } else if (!allowed && link) link.remove();
    else if (link) link.textContent = Cloud.role === 'owner' ? 'Owner dashboard' : 'Teacher dashboard';
  }
  window.addEventListener('role-change', roleNav); roleNav();
  // Numbers count up when a screen appears.
  window.countUp = root => (root || document).querySelectorAll('[data-count]').forEach(el => {
    const to = Number(el.dataset.count) || 0, t0 = performance.now();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || to === 0) return (el.textContent = to);
    const tick = t => { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  setTimeout(() => document.getElementById('boot').classList.add('off'), 250);
})();
