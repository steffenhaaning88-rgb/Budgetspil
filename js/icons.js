/* Egne Penge – grafik: avatarer og ikoner som inline SVG. */
'use strict';

function avatarSVG(role, size) {
  const [skin, hair, accent] = role.colors;
  const hairs = {
    mathilde: `<path d="M18 46c-4-22 8-34 32-34s36 12 32 34c-2-10-8-16-14-18-6 8-22 12-38 10-6 2-10 4-12 8z" fill="${hair}"/><path d="M20 44c-6 14-4 30 4 40l8-4c-6-10-8-22-6-34z" fill="${hair}"/><path d="M80 44c6 14 4 30-4 40l-8-4c6-10 8-22 6-34z" fill="${hair}"/>`,
    ahmed: `<path d="M22 42c-2-18 10-28 28-28s30 10 28 28c-4-6-10-10-16-10l-4 4-6-4-6 4-6-4c-8 0-14 4-18 10z" fill="${hair}"/>`,
    sofie: `<path d="M18 50c-4-24 10-38 32-38s36 14 32 38c-4-12-12-20-22-22-10 6-26 8-38 6-2 4-4 10-4 16z" fill="${hair}"/><circle cx="50" cy="12" r="9" fill="${hair}"/>`,
    jonas: `<path d="M22 40c0-16 12-24 28-24s28 8 28 24c-6-4-14-6-28-6s-22 2-28 6z" fill="${hair}"/><rect x="20" y="34" width="60" height="7" rx="3" fill="${accent}"/><path d="M20 38h60l8 4H20z" fill="${accent}"/>`
  };
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="50" cy="50" r="50" fill="${accent}" opacity=".18"/>
    <path d="M14 100c2-20 16-30 36-30s34 10 36 30z" fill="${accent}"/>
    <path d="M42 62h16v12c-4 4-12 4-16 0z" fill="${skin}"/>
    <ellipse cx="50" cy="46" rx="26" ry="28" fill="${skin}"/>
    <ellipse cx="41" cy="48" rx="3" ry="3.6" fill="#1b1b2b"/><ellipse cx="59" cy="48" rx="3" ry="3.6" fill="#1b1b2b"/>
    <path d="M42 60c4 4 12 4 16 0" stroke="#1b1b2b" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="34" cy="56" rx="4" ry="2.4" fill="#ff7a6b" opacity=".35"/><ellipse cx="66" cy="56" rx="4" ry="2.4" fill="#ff7a6b" opacity=".35"/>
    ${hairs[role.id] || ''}
  </svg>`;
}

const ICONS = {
  music: '<path d="M24 46V16l22-5v30"/><circle cx="18" cy="46" r="6"/><circle cx="40" cy="41" r="6"/>',
  clock: '<circle cx="32" cy="32" r="22"/><path d="M32 18v15l10 6"/>',
  shoe: '<path d="M8 40c6 0 10-14 16-14 4 6 14 8 24 10 6 1 8 4 8 8v4H8z"/><path d="M8 48h48"/>',
  chest: '<rect x="10" y="26" width="44" height="26" rx="3"/><path d="M10 26c0-10 8-14 22-14s22 4 22 14"/><rect x="28" y="30" width="8" height="10" rx="2"/>',
  game: '<path d="M14 24h36c6 0 10 8 10 18 0 8-6 10-10 6l-6-6H20l-6 6c-4 4-10 2-10-6 0-10 4-18 10-18z"/><path d="M20 30v8M16 34h8"/><circle cx="42" cy="32" r="2"/><circle cx="48" cy="36" r="2"/>',
  coin: '<ellipse cx="32" cy="32" rx="20" ry="20"/><path d="M32 20v24M26 26h9a4 4 0 0 1 0 8h-6a4 4 0 0 0 0 8h9"/>',
  pizza: '<path d="M10 16c14-6 30-6 44 0L32 56z"/><circle cx="26" cy="24" r="3"/><circle cx="38" cy="26" r="3"/><circle cx="32" cy="38" r="3"/>',
  phone: '<rect x="20" y="8" width="24" height="48" rx="4"/><path d="M28 50h8"/>',
  hand: '<path d="M10 40h12l10 6h14c3 0 3-5 0-5H34"/><path d="M22 36l10-4c4-2 8 0 10 2l10 8c2 2 0 6-3 4"/><circle cx="40" cy="16" r="7"/>',
  play: '<rect x="8" y="12" width="48" height="36" rx="5"/><path d="M27 22v16l13-8z"/>',
  tag: '<path d="M30 8h22v22L28 54 8 34z"/><circle cx="44" cy="16" r="3"/>',
  cup: '<path d="M12 22h32v16a14 14 0 0 1-14 14h-4a14 14 0 0 1-14-14z"/><path d="M44 26h4a6 6 0 0 1 0 12h-4"/><path d="M22 8c-2 4 2 6 0 10M32 8c-2 4 2 6 0 10"/>',
  tent: '<path d="M6 52L32 12l26 40z"/><path d="M32 12v40M24 52l8-14 8 14"/>',
  gift: '<rect x="10" y="24" width="44" height="30" rx="2"/><path d="M8 24h48v-8H8zM32 16v38"/><path d="M32 16c-6-10-16-8-12-2 2 2 8 2 12 2 4 0 10 0 12-2 4-6-6-8-12 2"/>',
  bike: '<circle cx="16" cy="42" r="10"/><circle cx="48" cy="42" r="10"/><path d="M16 42l10-18h14l8 18M26 24l8 18h-18M38 16h6"/>',
  tooth: '<path d="M18 10c6 0 8 4 14 4s8-4 14-4c8 0 10 10 8 18-2 8-4 14-6 24-1 4-6 4-7 0l-3-12c-1-4-5-4-6 0l-3 12c-1 4-6 4-7 0-2-10-4-16-6-24-2-8 0-18 8-18z"/>',
  wrench: '<path d="M42 8a14 14 0 0 0-12 18L8 48l8 8 22-22a14 14 0 0 0 18-12l-8 4-6-6 4-8z"/>',
  paper: '<path d="M14 6h26l10 10v42H14z"/><path d="M40 6v10h10M22 28h20M22 36h20M22 44h12"/>',
  ticket: '<path d="M8 18h48v10a4 4 0 0 0 0 8v10H8V36a4 4 0 0 0 0-8z"/><path d="M24 18v28" stroke-dasharray="3 4"/>',
  cart: '<path d="M6 12h8l6 28h28l6-20H18"/><circle cx="24" cy="50" r="4"/><circle cx="44" cy="50" r="4"/>',
  house: '<path d="M8 30L32 10l24 20"/><path d="M14 26v28h36V26"/><rect x="26" y="38" width="12" height="16"/>'
};

function iconSVG(name, size) {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.coin}</svg>`;
}
