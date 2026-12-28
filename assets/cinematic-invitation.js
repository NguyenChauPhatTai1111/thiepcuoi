(() => {
    const button = document.querySelector('#invitationAutoscroll');
    const label = button.querySelector('span');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let opened = false, enabled = false, frame = 0, lastTime = 0, position = 0, startTimer, waiting = false;
    const blocked = () => document.hidden || document.body.classList.contains('lock') ||
        !!document.querySelector('dialog[open], input:focus, textarea:focus, select:focus');
    const update = () => {
        button.setAttribute('aria-pressed', String(enabled));
        label.textContent = enabled ? 'Tạm dừng cuộn' : 'Tự cuộn thiệp';
        button.setAttribute('aria-label', enabled ? 'Tạm dừng tự cuộn thiệp' : 'Bật tự cuộn thiệp');
    };
    const stopFrame = () => { cancelAnimationFrame(frame); frame = 0; lastTime = 0; };
    const pause = () => { clearTimeout(startTimer); waiting = false; enabled = false; stopFrame(); update(); };
    function step(now) {
        if (!enabled || blocked()) { stopFrame(); return; }
        const end = document.documentElement.scrollHeight - innerHeight;
        if (lastTime) position += Math.min(now - lastTime, 64) * .032;
        lastTime = now;
        window.scrollTo({ top:Math.min(position, end), behavior:'instant' });
        if (position >= end - 1) { pause(); return; }
        frame = requestAnimationFrame(step);
    }
    const sync = () => {
        if (!opened || !enabled || waiting || blocked()) { stopFrame(); return; }
        if (!frame) { position = scrollY; lastTime = 0; frame = requestAnimationFrame(step); }
    };
    function start() {
        if (opened) return;
        opened = true; button.hidden = false; enabled = !motion.matches; update();
        waiting = true;
        startTimer = setTimeout(() => { waiting = false; sync(); }, 2200);
    }
    button.addEventListener('click', () => {
        if (enabled) pause();
        else { enabled = true; update(); sync(); }
    });
    window.addEventListener('wheel', pause, { passive:true });
    document.addEventListener('invitation:pause-scroll', pause);
    document.addEventListener('pointerdown', event => { if (!event.target.closest?.('#invitationAutoscroll')) pause(); }, { passive:true });
    document.addEventListener('keydown', event => {
        if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Tab','Enter','Escape'].includes(event.key) && !event.target.closest?.('#invitationAutoscroll')) pause();
    });
    document.addEventListener('focusin', event => { if (event.target.matches?.('input, textarea, select')) pause(); });
    document.addEventListener('click', event => { if (event.target.closest?.('a')) pause(); });
    document.addEventListener('visibilitychange', () => {
        document.body.classList.toggle('cinema-suspended', document.hidden); sync();
    });
    new MutationObserver(sync).observe(document.body, { attributes:true, attributeFilter:['class'] });
    document.addEventListener('invitation:opened', start, { once:true });
    if (document.body.classList.contains('invite-opened')) start();
    motion.addEventListener('change', () => { if (motion.matches) pause(); });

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
