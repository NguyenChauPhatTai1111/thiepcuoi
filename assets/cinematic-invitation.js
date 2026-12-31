(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const greeting = document.querySelector('#greeting');
    const layer = document.querySelector('#heartLayer');
    for (let i = 0; i < 32; i++) {
        const heart = document.createElement('i');
        heart.textContent = '♥';
        heart.style.left = (i + Math.random()) * 100 / 32 + '%';
        heart.style.fontSize = 10 + Math.random() * 15 + 'px';
        heart.style.animationDuration = 8 + Math.random() * 9 + 's';
        heart.style.animationDelay = -Math.random() * 17 + 's';
        layer.append(heart);
    }
    layer.append(document.createElement('b'), document.createElement('b'));

    const mobileInput = matchMedia('(pointer: coarse)');
    const pointers = new Set();
    let opened = false, frame = 0, timer, last, position, appliedScroll, activeTouches = 0;
    const blocked = () => !opened || activeTouches > 0 || pointers.size > 0 || motion.matches || document.hidden ||
        document.body.classList.contains('lock') ||
        document.querySelector('dialog[open], input:focus, textarea:focus, select:focus, [contenteditable]:focus');
    function step(now) {
        frame = 0;
        if (blocked()) return;
        const currentScroll = scrollY;
        if (currentScroll !== appliedScroll) position = currentScroll;
        const end = document.documentElement.scrollHeight - innerHeight;
        position += Math.min(now - last, 64) * .032;
        last = now;
        window.scrollTo({top: Math.min(position, end), behavior:'instant'});
        appliedScroll = scrollY;
        if (position < end) frame = requestAnimationFrame(step);
    }
    function pause() {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        frame = 0;
        if (!opened || activeTouches > 0 || pointers.size > 0) return;
        timer = setTimeout(() => {
            if (blocked()) return;
            if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) return;
            position = appliedScroll = scrollY;
            last = performance.now();
            frame = requestAnimationFrame(step);
        }, mobileInput.matches ? 50000 : 3000);
    }
    document.addEventListener('invitation:opened', () => {
        opened = true;
        greeting.showModal();
        setTimeout(() => greeting.close(), 4200);
    }, {once:true});
    for (const type of ['wheel','pointermove','keydown','focusin','focusout','close','invitation:pause-scroll']) {
        document.addEventListener(type, pause, {capture:true, passive:true});
    }
    for (const type of ['touchstart','touchmove','touchend','touchcancel']) {
        window.addEventListener(type, event => {
            activeTouches = event.touches.length;
            pause();
        }, {capture:true, passive:true});
    }
    window.addEventListener('pointerdown', event => {
        pointers.add(event.pointerId);
        pause();
    }, {capture:true, passive:true});
    for (const type of ['pointerup','pointercancel']) {
        window.addEventListener(type, event => {
            pointers.delete(event.pointerId);
            pause();
        }, {capture:true, passive:true});
    }
    window.addEventListener('blur', () => {
        pointers.clear();
        activeTouches = 0;
        pause();
    });
    window.addEventListener('scroll', () => {
        // Count native momentum scrolling as activity after the finger lifts.
        if (mobileInput.matches && !frame) pause();
    }, {passive:true});
    document.addEventListener('visibilitychange', () => {
        document.body.classList.toggle('cinema-suspended', document.hidden);
        pause();
    });
    new MutationObserver(pause).observe(document.body, {attributeFilter:['class']});
    motion.addEventListener('change', pause);
    if (motion.matches) return;


    const targets = [...document.querySelectorAll('.couple-scene-copy > *, .couple-scene-art, .family-card, .eventgrid .card, .wedding-details, .bride-gallery-heading')];
    const reveal = target => { target.classList.add('cinema-visible'); observer?.unobserve(target); };
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
    }, { threshold:.08 });
    targets.forEach((target, index) => {
        target.classList.add('cinema-ready');
        target.style.setProperty('--cinema-delay', `${index % 3 * 100}ms`);
        observer.observe(target);
        target.addEventListener('focusin', () => reveal(target));
    });
})();
