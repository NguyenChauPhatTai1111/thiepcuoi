// Inline SVG keeps controls crisp and aligned across Android and iOS fonts.
(() => {
    const paths = {
        close:'<path d="m6 6 12 12M18 6 6 18"/>',
        left:'<path d="m10 5-7 7 7 7M3 12h18"/>',
        right:'<path d="m14 5 7 7-7 7M21 12H3"/>',
        outward:'<path d="M7 17 17 7M7 7h10v10"/>',
        down:'<path d="M12 3v18m-6-6 6 6 6-6"/>',
        envelope:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="18" cy="16" rx="3" ry="3"/>',
        'music-off':'<path d="M9 18v-5M9 6V5l12-2v13M13 8l8-1M3 3l18 18"/><ellipse cx="6" cy="18" rx="3" ry="3"/><path d="M19.6 13.5a3 3 0 1 0 1.1 4.2"/>'
    };
    function set(element,name) {
        if (!element || !paths[name]) return;
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('class','ui-icon');
        svg.setAttribute('fill','none'); svg.setAttribute('stroke','currentColor');
        svg.setAttribute('stroke-width','1.6'); svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round');
        svg.setAttribute('aria-hidden','true'); svg.setAttribute('focusable','false');
        svg.innerHTML = paths[name]; element.replaceChildren(svg);
    }
    function link(element,name = 'outward') {
        if (!element) return;
        const label = document.createElement('span');
        label.className = 'icon-link-text';
        label.textContent = element.textContent.replace(/[↗↓]/gu,'').trim();
        const icon = document.createElement('span');
        icon.className = 'icon-link-mark'; icon.setAttribute('aria-hidden','true');
        set(icon,name); element.replaceChildren(label,icon); element.classList.add('icon-link');
    }
    window.WeddingIcons = { set, link };
    for (const [selector,name] of [
        ['#music','music-off'], ['#albumPrev','left'], ['#albumNext','right'],
        ['.lightbox-prev','left'], ['.lightbox-next','right'], ['.lightbox-close','close'],
        ['.gift-dialog-close','close'],
        ['#open span[aria-hidden]','outward']
    ]) set(document.querySelector(selector),name);
    document.querySelectorAll('.text-link,.outline,.envelope-open,.memory-deck-hint,.scroll').forEach(element => {
        if (/[↗↓]/u.test(element.textContent)) link(element,element.textContent.includes('↓') ? 'down' : 'outward');
    });
})();
