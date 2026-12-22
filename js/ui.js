// Shared helpers: escaping, the page chrome and the icons.

export const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export const searchHref = q => `#/?q=${encodeURIComponent(q)}`;

const ICON_THEME = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
  <circle cx="10" cy="10" r="7.25" stroke="currentColor" stroke-width="1.5"/>
  <path d="M10 2.75a7.25 7.25 0 010 14.5z" fill="currentColor"/></svg>`;

// The notice shares the sticky bar with the navigation, so it is on screen at
// every scroll position, and in any screenshot taken of the site.
export function header(active) {
  const link = (href, id, label) =>
    `<a href="${href}" class="${id}"${active === id ? ' aria-current="page"' : ''}>${label}</a>`;
  return `
  <header class="bar">
    <div class="wrap">
      <a class="logo" href="#/">Traceline</a>
      <p class="notice">Everyone here is invented. No lookup ever happens.</p>
      <nav aria-label="Main">
        ${link('#/pricing', 'pricing', 'How this genre charges')}
        ${link('#/about', 'about', 'How it works')}
        <button type="button" id="themeToggle" class="icon-btn" aria-label="Switch between light and dark">${ICON_THEME}</button>
      </nav>
    </div>
  </header>`;
}

export function footer() {
  return `
  <footer class="foot">
    <div class="wrap">
      <p>Traceline is a demo built on invented data. No real people, no real records, not a consumer report.</p>
      <nav aria-label="Footer"><a href="#/">Search</a><a href="#/pricing">How this genre charges</a><a href="#/about">How it works</a></nav>
    </div>
  </footer>`;
}
