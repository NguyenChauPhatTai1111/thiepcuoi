(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (!('IntersectionObserver' in window)) return;

    const passages = document.querySelectorAll('[data-typewriter], main :is(h1,h2,h3,h4,.eyebrow), #cover :is(h1,.cover-kicker)');
    const segmenter = typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter('vi', { granularity:'grapheme' })
        : null;
    const running = new Set();

    function sealAfterReading(paragraph) {
        const copy = document.createElement('typewriter-text');
        copy.append(...paragraph.childNodes);

        const seal = document.createElement('button');
        seal.type = 'button';
        seal.className = 'typewriter-seal';
        seal.setAttribute('aria-expanded', 'false');
        seal.textContent = 'Đọc lại';
        seal.addEventListener('click', () => {
            const expanded = seal.getAttribute('aria-expanded') === 'true';
            copy.hidden = expanded;
            seal.setAttribute('aria-expanded', String(!expanded));
            seal.textContent = expanded ? 'Đọc lại' : 'Gấp thư';
        });
        paragraph.append(copy);
        setTimeout(() => {
            if (motion.matches) return;
            copy.hidden = true;
            paragraph.append(seal);
        }, 30000);
    }

    function typeParagraph(paragraph) {
        const original = document.createElement('typewriter-text');
        original.className = 'typewriter-original';
        original.append(...paragraph.childNodes);

        const copy = document.createElement('typewriter-text');
        copy.setAttribute('aria-hidden', 'true');
        copy.append(...Array.from(original.childNodes, node => node.cloneNode(true)));
        const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);
        const parts = [];
        let length = 0;
        for (const node of textNodes) {
            const text = node.data.replace(/\s+/gu, ' ');
            const letters = segmenter ? Array.from(segmenter.segment(text), item => item.segment) : Array.from(text);
            const prefix = document.createTextNode('');
            const tail = document.createElement('typewriter-text');
            tail.className = 'typewriter-tail';
            node.replaceWith(prefix, tail);
            parts.push({ prefix, tail, letters, offset:length });
            length += letters.length;
        }

        paragraph.append(original, copy);
        const start = performance.now();
        const duration = Math.min(9500, Math.max(650, length * 55));
        let frame, previous = -1;
        function finish() {
            cancelAnimationFrame(frame);
            running.delete(finish);
            paragraph.replaceChildren(...original.childNodes);
            if (paragraph.matches('[data-typewriter]:not([data-typewriter="keep"])') && !motion.matches) {
                sealAfterReading(paragraph);
            }
        }

        function draw(now) {
            const count = Math.max(1, Math.floor(length * (now - start) / duration));
            if (count >= length) {
                finish();
                return;
            }
            if (count !== previous) {
                for (const { prefix, tail, letters, offset } of parts) {
                    const visible = Math.max(0, count - offset);
                    prefix.data = letters.slice(0, visible).join('');
                    tail.textContent = letters.slice(visible).join('');
                    tail.toggleAttribute('data-caret', count >= offset && visible < letters.length);
                }
                previous = count;
            }
            frame = requestAnimationFrame(draw);
        }

        running.add(finish);
        draw(start);
    }

    const observer = new IntersectionObserver(entries => {
        if (motion.matches) return;
        for (const { target, isIntersecting } of entries) {
            if (isIntersecting && !target.closest('details:not([open])')) {
                observer.unobserve(target);
                typeParagraph(target);
            }
        }
    }, { threshold:.35 });

    function start() {
        if (!motion.matches) passages.forEach(passage => {
            if (!passage.closest('#cover')) observer.observe(passage);
        });
    }

    motion.addEventListener('change', () => {
        if (!motion.matches) return;
        observer.disconnect();
        running.forEach(finish => finish());
    });
    if (!motion.matches) {
        const loader = document.querySelector('.loader');
        const observeCover = () => {
            if (!loader.classList.contains('hide')) return;
            loaderObserver.disconnect();
            passages.forEach(passage => { if (passage.closest('#cover')) observer.observe(passage); });
        };
        const loaderObserver = new MutationObserver(observeCover);
        loaderObserver.observe(loader, { attributeFilter:['class'] });
        observeCover();
    }
    if (document.body.classList.contains('invite-opened')) start();
    else document.addEventListener('invitation:opened', start, { once:true });
})();
