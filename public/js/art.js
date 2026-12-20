/* Illustration kit: layered-gradient "3D" objects drawn as inline SVG, so there are no image files to load. */
(function () {
  let n = 0;
  const id = () => 'a' + (++n);
  const grad = (i, a, b, v) => `<linearGradient id="${i}" ${v ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0" y1="0" x2="1" y2="1"'}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const svg = (vb, body, cls = '', label = '') => `<svg class="art ${cls}" ${cls === 'scene' ? 'preserveAspectRatio="xMidYMid slice"' : cls === 'hero-art' ? 'preserveAspectRatio="xMaxYMid slice"' : ''} viewBox="${vb}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

  const mic = () => { const g = id(), h = id(), m = id();
    return svg('0 0 200 260', `<defs>${grad(g, '#9a7bff', '#4b2fd0')}${grad(h, '#6ff0ff', '#2a8fe8', 1)}<radialGradient id="${m}" cx=".35" cy=".25"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="100" cy="246" rx="62" ry="10" fill="#000" opacity=".35"/>
    <path d="M100 196v36M70 238h60" stroke="url(#${g})" stroke-width="10" stroke-linecap="round"/>
    <path d="M52 112c0 34 21 60 48 60s48-26 48-60" fill="none" stroke="url(#${h})" stroke-width="9" stroke-linecap="round"/>
    <rect x="66" y="20" width="68" height="132" rx="34" fill="url(#${g})"/>
    <g stroke="#ffffff55" stroke-width="3" stroke-linecap="round"><path d="M80 52h40M80 70h40M80 88h40M80 106h40M80 124h40"/></g>
    <rect x="66" y="20" width="68" height="132" rx="34" fill="url(#${m})"/>
    <rect x="76" y="30" width="10" height="100" rx="5" fill="#fff" opacity=".28"/>`, 'mic', 'Microphone'); };

  const headphones = () => { const g = id(), b = id();
    return svg('0 0 220 200', `<defs>${grad(g, '#ffc98a', '#ff8a3d')}${grad(b, '#8e72ff', '#4b2fd0')}</defs>
    <ellipse cx="110" cy="186" rx="70" ry="9" fill="#000" opacity=".3"/>
    <path d="M34 112C34 48 70 16 110 16s76 32 76 96" fill="none" stroke="url(#${b})" stroke-width="14" stroke-linecap="round"/>
    <rect x="18" y="98" width="44" height="76" rx="20" fill="url(#${g})"/><rect x="158" y="98" width="44" height="76" rx="20" fill="url(#${g})"/>
    <rect x="26" y="108" width="12" height="56" rx="6" fill="#fff" opacity=".35"/><rect x="166" y="108" width="12" height="56" rx="6" fill="#fff" opacity=".35"/>`, 'phones', 'Headphones'); };

  const book = (a = '#7957ff', b = '#48ddf5') => { const g = id(), p = id();
    return svg('0 0 160 180', `<defs>${grad(g, a, b)}${grad(p, '#fff', '#d9d6ee', 1)}</defs>
    <ellipse cx="82" cy="170" rx="56" ry="7" fill="#000" opacity=".3"/>
    <path d="M30 20l84-10v140l-84 10z" fill="url(#${g})"/><path d="M114 10l16 8v140l-16-8z" fill="url(#${p})"/><path d="M30 20l-8 6v140l8-6z" fill="#000" opacity=".25"/>
    <path d="M46 44h52M46 60h40" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/><circle cx="84" cy="112" r="14" fill="#fff" opacity=".22"/>`, 'book', 'Book'); };

  const trophy = () => { const g = id(), b = id();
    return svg('0 0 160 190', `<defs>${grad(g, '#ffe58a', '#ff9d2e', 1)}${grad(b, '#8e72ff', '#4b2fd0', 1)}</defs>
    <ellipse cx="80" cy="180" rx="50" ry="7" fill="#000" opacity=".3"/>
    <path d="M44 40H18c0 34 14 46 34 50M116 40h26c0 34-14 46-34 50" fill="none" stroke="url(#${g})" stroke-width="9" stroke-linecap="round"/>
    <path d="M40 22h80v36c0 30-18 52-40 52s-40-22-40-52z" fill="url(#${g})"/><path d="M52 30h12v52c-8-8-12-22-12-36z" fill="#fff" opacity=".4"/>
    <rect x="72" y="108" width="16" height="26" fill="url(#${g})"/><rect x="48" y="134" width="64" height="30" rx="8" fill="url(#${b})"/><path d="M80 142l4 8h9l-7 6 3 9-9-5-9 5 3-9-7-6h9z" fill="#ffe58a"/>`, 'trophy', 'Trophy'); };

  const card = (w, c) => { const g = id();
    return svg('0 0 140 100', `<defs>${grad(g, c[0], c[1])}</defs><rect x="6" y="6" width="128" height="88" rx="16" fill="url(#${g})"/><rect x="20" y="22" width="60" height="9" rx="4.5" fill="#fff" opacity=".9"/><rect x="20" y="42" width="96" height="6" rx="3" fill="#fff" opacity=".5"/><rect x="20" y="56" width="80" height="6" rx="3" fill="#fff" opacity=".5"/><text x="20" y="84" font-size="13" font-weight="800" fill="#fff" font-family="Space Grotesk,sans-serif">${w}</text>`, 'vcardart'); };

  const examiner = () => { const g = id(), s = id();
    return svg('0 0 80 80', `<defs>${grad(g, '#7957ff', '#48ddf5')}${grad(s, '#ffd8b8', '#f2b38c', 1)}</defs>
    <circle cx="40" cy="40" r="40" fill="url(#${g})"/>
    <path d="M20 80c2-16 12-22 20-22s18 6 20 22z" fill="#151b38"/><path d="M34 54h12v8H34z" fill="#e8a77f"/>
    <ellipse cx="40" cy="36" rx="14" ry="16" fill="url(#${s})"/><path d="M25 33c0-14 8-19 15-19s15 5 15 19c-4-6-10-9-15-9s-11 3-15 9z" fill="#2a1d4a"/>
    <circle cx="34" cy="37" r="1.9" fill="#2a1d4a"/><circle cx="46" cy="37" r="1.9" fill="#2a1d4a"/>
    <g class="mouth"><rect x="36" y="45" width="8" height="3" rx="1.5" fill="#b25a4a"/></g>
    <path d="M22 38a18 20 0 0 1 36 0" fill="none" stroke="#fff" stroke-width="3"/><rect x="18" y="34" width="6" height="12" rx="3" fill="#fff"/><rect x="56" y="34" width="6" height="12" rx="3" fill="#fff"/><path d="M56 44c0 8-6 12-14 12" fill="none" stroke="#fff" stroke-width="2"/><circle cx="41" cy="56" r="2.5" fill="#ffad66"/>`, 'examiner', 'Examiner'); };

  const explorer = () => { const g = id(), s = id();
    return svg('0 0 140 200', `<defs>${grad(g, '#ffad66', '#ff6b4a', 1)}${grad(s, '#ffd8b8', '#f0b08a', 1)}</defs>
    <ellipse cx="70" cy="192" rx="40" ry="6" fill="#000" opacity=".3"/>
    <rect x="36" y="76" width="24" height="60" rx="12" fill="#ffad66"/>
    <path d="M44 74c0-10 12-14 26-14s26 4 26 14v66H44z" fill="url(#${g})"/>
    <rect x="48" y="138" width="18" height="48" rx="9" fill="#151b38"/><rect x="74" y="138" width="18" height="48" rx="9" fill="#151b38"/><rect x="44" y="180" width="26" height="12" rx="6" fill="#fff"/><rect x="72" y="180" width="26" height="12" rx="6" fill="#fff"/>
    <rect x="90" y="86" width="14" height="44" rx="7" fill="url(#${g})"/>
    <circle cx="72" cy="40" r="26" fill="url(#${s})"/><path d="M46 38c0-20 12-28 26-28s26 8 26 28c-6-10-16-14-26-14s-20 4-26 14z" fill="#2a1d4a"/>
    <circle cx="64" cy="44" r="2.6" fill="#2a1d4a"/><circle cx="82" cy="44" r="2.6" fill="#2a1d4a"/><path d="M65 54c4 4 12 4 16 0" fill="none" stroke="#a24f3a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M44 42a28 30 0 0 1 56 0" fill="none" stroke="#48ddf5" stroke-width="5"/><rect x="38" y="36" width="10" height="20" rx="5" fill="#48ddf5"/><rect x="96" y="36" width="10" height="20" rx="5" fill="#48ddf5"/>`, 'explorer', 'Student explorer'); };

  const hero = () => { const sky = id(), m1 = id(), m2 = id(), gl = id();
    return svg('0 0 640 340', `<defs>${grad(sky, '#1a1f4a', '#3a2a8f', 1)}${grad(m1, '#3b3a8e', '#1c1b52', 1)}${grad(m2, '#2a2a78', '#12143a', 1)}<radialGradient id="${gl}"><stop offset="0" stop-color="#48ddf5" stop-opacity=".55"/><stop offset="1" stop-color="#48ddf5" stop-opacity="0"/></radialGradient></defs>
    <rect width="640" height="340" fill="url(#${sky})"/><circle cx="470" cy="96" r="120" fill="url(#${gl})"/><circle cx="470" cy="96" r="34" fill="#fff4d6"/><circle cx="458" cy="88" r="34" fill="#3a2a8f" opacity=".0"/>
    <g fill="#fff"><circle cx="60" cy="40" r="2"/><circle cx="160" cy="80" r="1.6"/><circle cx="260" cy="30" r="2.2"/><circle cx="360" cy="70" r="1.5"/><circle cx="560" cy="40" r="2"/><circle cx="600" cy="130" r="1.6"/><circle cx="110" cy="130" r="1.4"/></g>
    <path d="M0 250L110 140l60 70 80-110 120 150 90-80 100 110 80-70V340H0z" fill="url(#${m1})"/><path d="M110 140l22 26-22 12-18-14zM250 100l24 32-24 14-22-18z" fill="#fff" opacity=".35"/>
    <path d="M0 300l90-60 80 50 110-70 110 80 100-60 150 70v30H0z" fill="url(#${m2})"/>
    <g class="float f1" transform="translate(70 70) rotate(-12)"><rect width="74" height="50" rx="10" fill="#7957ff"/><rect x="10" y="12" width="34" height="6" rx="3" fill="#fff"/><rect x="10" y="26" width="52" height="5" rx="2.5" fill="#fff" opacity=".6"/></g>
    <g class="float f2" transform="translate(300 40) rotate(8)"><rect width="84" height="54" rx="10" fill="#ffad66"/><text x="12" y="34" font-size="18" font-weight="800" fill="#2a1600" font-family="Space Grotesk,sans-serif">fluency</text></g>
    <g class="float f3" transform="translate(190 130) rotate(-6)"><rect width="70" height="46" rx="10" fill="#48ddf5"/><text x="10" y="30" font-size="16" font-weight="800" fill="#06323d" font-family="Space Grotesk,sans-serif">Band 8</text></g>`, 'hero-art'); };

  const wave = () => `<span class="wavebars" aria-hidden="true">${'<i></i>'.repeat(18)}</span>`;
  const ICON = {
    home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
    spark: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z', exam: 'M5 3h11l3 3v15H5zM9 11h6M9 15h6M9 7h4', shuffle: 'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', cards: 'M7 4h11a2 2 0 0 1 2 2v11M4 8h11a2 2 0 0 1 2 2v10H6a2 2 0 0 1-2-2z', book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13',
    target: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1M12 12l8-8', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6', check: 'M5 12l5 5 9-10', menu: 'M4 6h16M4 12h16M4 18h16', close: 'M6 6l12 12M18 6L6 18',
    play: 'M8 5v14l11-7z', chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2', flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z', star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.3l1-6.2L3 9.7l6.2-.9z'
  };
  const icon = (k, w = 20) => `<svg class="ico" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k] || ICON.spark}"/></svg>`;

  // Category illustrations for the topic library: one scene each, in the shared palette.
  const SCENES = {
    tech: '<rect x="70" y="40" width="80" height="80" rx="14" fill="#fff" opacity=".92"/><rect x="86" y="56" width="48" height="48" rx="8" fill="#7957ff"/><g stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"><path d="M90 28v12M110 28v12M130 28v12M90 120v12M110 120v12M130 120v12M58 60h12M58 80h12M58 100h12M150 60h12M150 80h12M150 100h12"/></g><text x="110" y="87" font-size="22" font-weight="800" fill="#fff" text-anchor="middle" font-family="Space Grotesk,sans-serif">AI</text>',
    env: '<circle cx="110" cy="76" r="48" fill="#48ddf5"/><path d="M80 62c14-10 28 0 26 14s-16 16-22 28c-14-10-18-30-4-42zM116 52c14-6 28 4 24 20s-18 14-20 30c-10-8-16-38-4-50z" fill="#3fd68f"/><path d="M66 128c30 12 60 12 88 0" stroke="#fff" stroke-width="4" fill="none" opacity=".6"/>',
    urban: '<rect x="46" y="62" width="34" height="70" rx="4" fill="#fff" opacity=".9"/><rect x="88" y="38" width="38" height="94" rx="4" fill="#c5aeff"/><rect x="134" y="76" width="34" height="56" rx="4" fill="#fff" opacity=".75"/><g fill="#7957ff" opacity=".8"><rect x="54" y="72" width="8" height="8"/><rect x="66" y="72" width="8" height="8"/><rect x="54" y="90" width="8" height="8"/><rect x="66" y="90" width="8" height="8"/><rect x="98" y="50" width="8" height="8"/><rect x="110" y="50" width="8" height="8"/><rect x="98" y="68" width="8" height="8"/><rect x="110" y="68" width="8" height="8"/><rect x="98" y="86" width="8" height="8"/><rect x="110" y="86" width="8" height="8"/></g><path d="M30 132h160" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>',
    edu: '<path d="M110 40l70 30-70 30-70-30z" fill="#fff"/><path d="M72 88v26c10 10 26 14 38 14s28-4 38-14V88l-38 16z" fill="#c5aeff"/><path d="M176 74v36" stroke="#ffad66" stroke-width="5" stroke-linecap="round"/><circle cx="176" cy="114" r="6" fill="#ffad66"/>',
    society: '<circle cx="76" cy="70" r="16" fill="#fff"/><circle cx="110" cy="58" r="19" fill="#ffad66"/><circle cx="146" cy="70" r="16" fill="#fff"/><path d="M50 120c0-20 12-30 26-30s26 10 26 30zM84 120c0-24 12-36 26-36s26 12 26 36zM120 120c0-20 12-30 26-30s26 10 26 30z" fill="#fff" opacity=".9"/><path d="M84 120c0-24 12-36 26-36s26 12 26 36z" fill="#c5aeff"/>',
    sci: '<path d="M96 36h28v30l30 54a10 10 0 0 1-9 14H75a10 10 0 0 1-9-14l30-54z" fill="#fff" opacity=".92"/><path d="M80 104h60l14 26a10 10 0 0 1-9 14H75a10 10 0 0 1-9-14z" fill="#48ddf5"/><circle cx="102" cy="118" r="5" fill="#fff"/><circle cx="120" cy="108" r="4" fill="#fff"/><circle cx="112" cy="26" r="5" fill="#ffad66"/>',
    talk: '<path d="M50 40h80a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12H88l-24 20V104H50a12 12 0 0 1-12-12V52a12 12 0 0 1 12-12z" fill="#fff"/><path d="M170 66h-40a12 12 0 0 0-12 12v34a12 12 0 0 0 12 12h32l20 18v-18h8a12 12 0 0 0 12-12V78a12 12 0 0 0-12-12z" fill="#ffad66" transform="translate(-20 8)"/><g fill="#7957ff"><rect x="58" y="58" width="52" height="7" rx="3.5"/><rect x="58" y="74" width="36" height="7" rx="3.5"/></g>',
    life: '<circle cx="110" cy="80" r="44" fill="#fff" opacity=".9"/><path d="M110 50c-14 0-22 10-22 22 0 22 22 38 22 38s22-16 22-38c0-12-8-22-22-22z" fill="#ff6b8a"/><circle cx="110" cy="70" r="8" fill="#fff"/>'
  };
  const scene = (k, a, b) => { const g = id(); return svg('0 0 220 150', `<defs>${grad(g, a, b)}</defs><rect width="220" height="150" fill="url(#${g})"/><circle cx="190" cy="20" r="46" fill="#fff" opacity=".08"/>${SCENES[k] || SCENES.life}`, 'scene'); };

  const empty = (txt) => `<div class="empty">${mic()}<p>${txt}</p></div>`;
  window.Art = { mic, headphones, book, trophy, card, examiner, explorer, hero, wave, icon, scene, empty };
})();
