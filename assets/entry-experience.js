/* Entry owns resource readiness, focus, and the transition into the invitation. */
(() => {
    const cover = document.querySelector('#cover');
    const loader = document.querySelector('.entry-loader');
    const openButton = document.querySelector('#open');
    const skipOpening = document.querySelector('#skipOpening');
    const loadingSkip = document.querySelector('#entryLoadingSkip');
    const openingStatus = document.querySelector('#openingStatus');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const primaryImage = cover.querySelector('.welcome-photo img');
    let dismissed = false, opening = false, finished = false, openingTimer, fallbackTimer;

    const background = [...document.body.children]
        .filter(element => element !== cover && element !== loader && !element.matches('script, audio'))
        .map(element => ({ element, inert:element.inert }));
    background.forEach(({ element }) => { element.inert = true; });

    function dismissLoader() {
        if (dismissed) return;
        dismissed = true;
        clearTimeout(fallbackTimer);
        loader.classList.add('hide');
        loader.setAttribute('aria-hidden', 'true');
        loader.inert = true;
        cover.inert = false;
        cover.classList.add('is-ready');
        if (loader.contains(document.activeElement)) {
            openButton.focus({ preventScroll:true });
        } else if (document.activeElement === document.body) {
            cover.focus({ preventScroll:true });
        }
        document.dispatchEvent(new CustomEvent('invitation:ready'));
    }

    // Wait for the opening photograph, not every gallery image or the audio file.
    cover.inert = true;
    function imageReady(image) {
        return new Promise(resolve => {
            const settle = () => {
                if (!image.naturalWidth) {
                    const button = image.closest('button');
                    image.hidden = true;
                    button.classList.add('is-unavailable');
                    button.disabled = true;
                    button.setAttribute('aria-label', 'Ảnh kỷ niệm chưa sẵn sàng');
                }
                resolve();
            };
            if (image.complete) settle();
            else {
                image.addEventListener('load', settle, { once:true });
                image.addEventListener('error', settle, { once:true });
            }
        });
    }
    cover.querySelectorAll('.welcome-memory img').forEach(imageReady);
    const fontsReady = Promise.race([
        document.fonts?.ready || Promise.resolve(),
        new Promise(resolve => setTimeout(resolve, 600))
    ]);
    Promise.all([imageReady(primaryImage), fontsReady]).then(dismissLoader);
    fallbackTimer = setTimeout(dismissLoader, 3500);
    loadingSkip.addEventListener('click', dismissLoader);

    function finishOpening() {
        if (!opening || finished) return;
        finished = true;
        clearTimeout(openingTimer);
        cover.classList.add('open');
        cover.inert = true;
        cover.setAttribute('aria-hidden', 'true');
        window.scrollTo({ top:0, behavior:'instant' });
        background.forEach(({ element, inert }) => { element.inert = inert; });
        document.body.classList.remove('lock');
        document.body.classList.add('invite-opened');
        const hero = document.querySelector('.hero');
        hero.setAttribute('tabindex', '-1');
        hero.focus({ preventScroll:true });
        document.dispatchEvent(new CustomEvent('invitation:opened'));
        setTimeout(() => cover.remove(), motion.matches ? 0 : 450);
    }
    openButton.addEventListener('click', () => {
        if (opening) return;
        dismissLoader();
        opening = true;
        openButton.disabled = true;
        openButton.setAttribute('aria-busy', 'true');
        cover.classList.add('is-opening');
        cover.focus({ preventScroll:true });
        openingStatus.textContent = 'Mời bạn cùng chung vui…';
        openingTimer = setTimeout(finishOpening, motion.matches ? 0 : 450);
    });
    skipOpening.addEventListener('click', finishOpening);
    motion.addEventListener('change', () => { if (motion.matches) finishOpening(); });

    // Keep Tab within the active opening screen. The photo viewer manages its own focus.
    document.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || finished) return;
        const container = dismissed ? cover : loader;
        if (container.inert) return;
        const controls = [...container.querySelectorAll('button:not(:disabled), a[href], summary')]
            .filter(element => !element.hidden && element.getClientRects().length &&
                (!element.closest('details:not([open])') || element.matches('summary')));
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault(); last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault(); first?.focus();
        }
    });
})();
