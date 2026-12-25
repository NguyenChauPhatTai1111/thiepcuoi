// Fade each section into view immediately; CSS controls the two-second duration.
(() => {
    const sections = [...document.querySelectorAll('main > section:not(.hero)')];
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let observer;
    let opened = false;
    const reveal = section => {
        section.classList.add('section-visible');
        section.querySelectorAll('.reveal').forEach(item => item.classList.add('show'));
        observer?.unobserve(section);
    };
    const enter = section => {
        if (section.classList.contains('section-visible')) return;
        reveal(section);
    };
    const start = () => {
        if (opened) return;
        opened = true;
        sections.forEach(section => section.classList.add('section-awaiting'));
        document.documentElement.classList.add('section-motion-ready');
        observer = new IntersectionObserver(entries => {
            entries.forEach(({target, isIntersecting}) => {
                if (isIntersecting && !document.hidden) enter(target);
            });
        }, {threshold: 0, rootMargin: '0px 0px -10% 0px'});
        sections.forEach(section => observer.observe(section));
    };
    document.addEventListener('invitation:opened', start, {once:true});
    if (document.body.classList.contains('invite-opened')) start();
    // Keyboard users can reach content directly without waiting on an invisible control.
    sections.forEach(section => section.addEventListener('focusin', () => reveal(section)));
    motion.addEventListener('change', () => { if (motion.matches) sections.forEach(reveal); });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && opened) sections.forEach(section => {
            const r=section.getBoundingClientRect();
            if(r.bottom>0 && r.top<innerHeight*.9) enter(section);
        });
    });
})();
