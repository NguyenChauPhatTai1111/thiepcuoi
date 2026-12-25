(() => {
    const form = document.querySelector('#form');
    const list = document.querySelector('#wishList');
    const status = document.querySelector('#wishStatus');
    const loadStatus = document.querySelector('#wishLoadStatus');
    const empty = document.querySelector('#wishEmpty');
    const retry = document.querySelector('#wishRetry');
    const viewport = document.querySelector('#wishViewport');
    const track = document.querySelector('#wishTrack');
    const pauseButton = document.querySelector('#wishAutoplay');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let endpoint = new URL('./api/wishes',document.baseURI);
    const phpEndpoint = new URL('./api/wishes.php',document.baseURI);
    let signature = '', clone, listHeight = 0, overflowing = false;
    let visible = false, hovering = false, touched = false, userPaused = false;
    let frame = 0, lastTime = 0, position = 0, touchTimer;
    let submitting = false, readSequence = 0, pendingSubmission;

    function stopScroll() { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
    function step(now) {
        if (lastTime) {
            position += Math.min(now - lastTime,64) * .018;
            if (position >= listHeight) position %= listHeight;
            viewport.scrollTop = position;
        }
        lastTime = now; frame = requestAnimationFrame(step);
    }
    function syncScroll() {
        const blocked = !overflowing || motion.matches || userPaused || !visible || hovering || touched ||
            document.hidden || viewport.contains(document.activeElement) || document.body.classList.contains('lock');
        if (blocked) stopScroll();
        else if (!frame) { position = viewport.scrollTop % listHeight; frame = requestAnimationFrame(step); }
        viewport.dataset.scrollState = !overflowing ? 'idle' : blocked ? 'paused' : 'running';
        pauseButton.hidden = !overflowing || motion.matches;
        pauseButton.textContent = userPaused || motion.matches ? 'Tiếp tục cuộn' : 'Tạm dừng cuộn';
        pauseButton.setAttribute('aria-pressed',String(userPaused || motion.matches));
    }
    function measure() {
        listHeight = list.offsetHeight;
        overflowing = !viewport.hidden && listHeight > viewport.clientHeight + 1;
        if (clone) clone.hidden = !overflowing || motion.matches;
        viewport.dataset.overflow = String(overflowing && !motion.matches);
        syncScroll();
    }
    function render(wishes) {
        const filtered = wishes.filter(wish => wish && typeof wish.name === 'string' && typeof wish.message === 'string' && wish.message.trim());
        const nextSignature = JSON.stringify(filtered);
        if (nextSignature === signature) return;
        signature = nextSignature; stopScroll();
        const items = document.createDocumentFragment();
        filtered.forEach(wish => {
            const item = document.createElement('li');
            const message = document.createElement('p'); message.textContent = wish.message;
            const name = document.createElement('h4'); name.textContent = wish.name;
            item.append(message,name); items.append(item);
        });
        list.replaceChildren(items); clone?.remove();
        clone = list.cloneNode(true); clone.removeAttribute('id'); clone.classList.add('wish-clone');
        clone.setAttribute('aria-hidden','true'); clone.inert = true; track.append(clone);
        empty.hidden = filtered.length > 0; viewport.hidden = !filtered.length;
        document.querySelector('#wishCount').textContent = filtered.length;
        viewport.scrollTop = 0; position = 0;
        measure();
    }

    async function request(options = {}) {
        if (!['http:','https:'].includes(location.protocol)) throw new Error('Sổ lời chúc chưa kết nối. Bạn thử mở lại thiệp từ đường dẫn trang web nhé.');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(),15000);
        try {
            const init = { cache:'no-store', credentials:'same-origin', ...options, signal:controller.signal };
            let response = await fetch(endpoint,init);
            // Some Apache hosts disable .htaccess rewrites. Fall back to the
            // explicit PHP route only after a genuine, unhandled 404.
            if (response.status === 404 && !response.headers.get('content-type')?.includes('application/json') && endpoint.href !== phpEndpoint.href) {
                response = await fetch(phpEndpoint,init);
                if (response.headers.get('content-type')?.includes('application/json')) endpoint = phpEndpoint;
            }
            let body;
            try { body = await response.json(); } catch { throw new Error('Sổ lời chúc chưa kết nối. Bạn thử lại sau nhé.'); }
            if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Chưa lưu được lời chúc. Bạn thử lại nhé.');
            if (!Array.isArray(body)) throw new Error('Chưa đọc được sổ lời chúc. Bạn thử lại nhé.');
            return body;
        } catch (error) {
            if (error.name === 'AbortError' || error instanceof TypeError) throw new Error('Kết nối đang chậm. Nội dung vẫn còn, bạn kiểm tra mạng rồi thử lại nhé.');
            throw error;
        } finally { clearTimeout(timer); }
    }
    async function refresh() {
        if (submitting) return;
        const sequence = ++readSequence;
        try {
            const wishes = await request();
            if (sequence !== readSequence || submitting) return;
            render(wishes); loadStatus.textContent = ''; retry.hidden = true;
        } catch (error) {
            if (sequence !== readSequence || submitting) return;
            loadStatus.textContent = error.message; retry.hidden = false;
        }
    }
    form.addEventListener('submit',async event => {
        event.preventDefault();
        if (submitting || !form.reportValidity()) return;
        const data = Object.fromEntries(new FormData(form));
        data.name = data.name.trim(); data.message = data.message.trim();
        if (!data.name) { status.textContent = 'Bạn điền tên trước khi gửi nhé.'; form.elements.name.focus(); return; }
        const fingerprint = JSON.stringify(data);
        if (pendingSubmission?.fingerprint !== fingerprint) {
            pendingSubmission = { fingerprint, id:crypto.randomUUID?.() || `wish-${Date.now()}-${Math.random().toString(36).slice(2)}` };
        }
        data.submissionId = pendingSubmission.id;
        submitting = true; readSequence++;
        const controls = [...form.elements].map(element => ({ element, disabled:element.disabled }));
        controls.forEach(({ element }) => { element.disabled = true; });
        form.setAttribute('aria-busy','true'); status.textContent = 'Đang gửi lời xác nhận của bạn…';
        try {
            const wishes = await request({ method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(data) });
            render(wishes); form.reset(); pendingSubmission = undefined;
            status.textContent = data.message ? 'Cảm ơn bạn! Lời xác nhận và lời chúc đã được gửi đến hai chúng mình. ♡' : 'Cảm ơn bạn! Hai chúng mình đã nhận được lời xác nhận. ♡';
            loadStatus.textContent = ''; retry.hidden = true;
        } catch (error) { status.textContent = error.message; }
        finally {
            submitting = false; form.removeAttribute('aria-busy');
            controls.forEach(({ element, disabled }) => { element.disabled = disabled; });
        }
    });
    retry.addEventListener('click',refresh);
    pauseButton.addEventListener('click',() => { userPaused = !userPaused; syncScroll(); });
    new ResizeObserver(measure).observe(list);
    new ResizeObserver(measure).observe(viewport);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; syncScroll(); },{ threshold:.05 }).observe(viewport);
    new MutationObserver(syncScroll).observe(document.body,{ attributes:true, attributeFilter:['class'] });
    viewport.addEventListener('mouseenter',() => { if (matchMedia('(hover: hover)').matches) { hovering = true; syncScroll(); } });
    viewport.addEventListener('mouseleave',() => { hovering = false; syncScroll(); });
    viewport.addEventListener('focusin',syncScroll);
    viewport.addEventListener('focusout',() => requestAnimationFrame(syncScroll));
    viewport.addEventListener('pointerdown',() => { clearTimeout(touchTimer); touched = true; syncScroll(); });
    const release = () => {
        if (!touched) return;
        clearTimeout(touchTimer); touchTimer = setTimeout(() => { touched = false; syncScroll(); },4000);
    };
    window.addEventListener('pointerup',release); window.addEventListener('pointercancel',release);
    motion.addEventListener('change',measure);
    document.addEventListener('visibilitychange',() => { syncScroll(); if (!document.hidden && visible) refresh(); });
    setInterval(() => { if (visible && !document.hidden && !document.body.classList.contains('lock')) refresh(); },45000);
    document.fonts.ready.then(measure);
    refresh();
})();
