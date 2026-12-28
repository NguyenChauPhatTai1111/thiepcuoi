// Each milestone has five replaceable files: assets/photos/story/01/01.jpg ... 06/05.jpg.
(() => {
    const pad = number => String(number).padStart(2, '0');
    const groups = new Map();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const photo = (src, caption, thumbnail = src) => ({ src, caption, thumbnail });
    const storyPhoto = (group, slot, caption) => photo(
        `assets/photos/story/${group}/${pad(slot)}.jpg`, caption,
        `assets/photos/story/${group}/thumbs/${pad(slot)}.jpg`);
    const trigger = (button, group, index) => {
        button.dataset.photoGroup = group;
        button.dataset.photoIndex = index;
        button.classList.add('photo-trigger');
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', 'lightbox');
    };

    document.querySelectorAll('.story-list > li').forEach((item, index) => {
        const id = pad(index + 1), key = `story-${id}`;
        const title = item.querySelector('h3').textContent;
        const photos = Array.from({ length:5 }, (_, slot) => storyPhoto(id, slot + 1, `${title} · Ảnh ${slot + 1}`));
        groups.set(key, photos);
        item.dataset.milestone = id;
        const copy = item.querySelector('div');
        copy.querySelector('a[href="#album"]')?.remove();
        const more = document.createElement('button');
        more.type = 'button'; more.className = 'text-link story-open';
        more.textContent = 'Xem 5 ảnh';
        window.WeddingIcons.link(more,'outward');
        trigger(more, key, 0); copy.append(more);
    });

    const slider = document.querySelector('#albumSlider');
    const track = slider.querySelector('.swiper-wrapper');
    const originals = [...slider.querySelectorAll('.album-item')];
    // Additional photographs from the local wedding shoot.
    [['01',1],['02',3],['03',4],['04',1],['05',4],['06',4]].forEach(([group, slot]) => {
        const entry = storyPhoto(group, slot, 'Một khoảnh khắc của Tài & Nhàn');
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'album-item'; button.dataset.full = entry.src;
        const img = document.createElement('img');
        img.src = entry.src; img.alt = entry.caption; img.loading = 'lazy'; img.decoding = 'async';
        img.width = 1200; img.height = 1800; button.append(img); originals.push(button);
    });
    const album = originals.map(button => photo(button.dataset.full, button.querySelector('img').alt));
    groups.set('album', album);
    const sequence = document.createElement('div'); sequence.className = 'album-sequence';
    originals.forEach((button, index) => {
        button.classList.remove('swiper-slide'); trigger(button, 'album', index);
        button.setAttribute('aria-label', `Xem ảnh ${index + 1}: ${album[index].caption}`);
        const label = document.createElement('span'); label.className = 'album-frame-label';
        label.textContent = `FRAME ${pad(index + 1)}`; button.append(label); sequence.append(button);
    });
    track.replaceChildren(sequence); track.className = 'album-track';
    const duplicate = sequence.cloneNode(true);
    duplicate.classList.add('album-duplicate'); duplicate.setAttribute('aria-hidden', 'true');
    duplicate.querySelectorAll('button').forEach(button => { button.tabIndex = -1; button.classList.remove('album-item'); button.classList.add('album-copy'); });
    track.append(duplicate);
    document.querySelector('#albumDots').hidden = true;
    document.querySelector('#albumPosition').textContent = `${pad(1)} — ${pad(album.length)}`;
    document.querySelector('.album-head > p:last-child').textContent = 'Ảnh tự trôi ngang · Kéo để xem · Chạm ảnh để phóng lớn';

    // The bride has her own collection; beach portraits lead, studio portraits are interspersed.
    const brideGrid = document.querySelector('#bridePhotoGrid');
    if (brideGrid) {
        const order = [1,16,2,20,3,23,4,25,5,6,17,7,18,8,19,9,21,10,22,11,24,12,26,13,27,14,28,15,29,30];
        const bridePhotos = order.map((number, index) => photo(
            `assets/photos/bride-gallery/${pad(number)}.jpg`,
            `Mỹ Nhàn · ${number <= 15 ? 'Một chiều bên biển' : 'Dịu dàng giữa những đóa hoa'} · ${pad(index + 1)}`,
            `assets/photos/bride-gallery/thumbs/${pad(number)}.jpg`));
        groups.set('bride', bridePhotos);
        const cards = bridePhotos.map((entry, index) => {
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'bride-photo-card';
            button.hidden = index >= 9;
            button.dataset.note = index === 0 ? 'Em và một chiều thật đẹp.' : order[index] <= 15 ? 'a little sunset' : 'my favorite girl';
            button.setAttribute('aria-label', `Xem ảnh cô dâu ${index + 1}: ${entry.caption}`);
            trigger(button, 'bride', index);
            const img = document.createElement('img');
            img.src = entry.thumbnail; img.alt = entry.caption;
            img.loading = 'lazy'; img.decoding = 'async'; img.width = 400; img.height = 600;
            button.append(img); return button;
        });
        brideGrid.replaceChildren(...cards);
        const viewAlbum = document.querySelector('#brideViewAlbum');
        trigger(viewAlbum, 'bride', 0); window.WeddingIcons.link(viewAlbum, 'outward');
        const expand = document.querySelector('#brideExpand');
        expand.addEventListener('click', () => {
            const expanded = expand.getAttribute('aria-expanded') !== 'true';
            cards.forEach((card, index) => { card.hidden = !expanded && index >= 9; });
            expand.setAttribute('aria-expanded', String(expanded));
            expand.textContent = expanded ? 'Thu gọn album' : 'Hiện thêm ảnh';
            if (!expanded) document.querySelector('.bride-gallery-actions').scrollIntoView({ block:'center', behavior:'instant' });
        });
    }

    // Give photographs outside the album the same viewer, including the hero and footer.
    const pagePhotos = [];
    const addPagePhoto = (button, entry) => {
        trigger(button, 'page', pagePhotos.length); pagePhotos.push(entry);
    };
    document.querySelectorAll('main [data-photo], #cover [data-photo]').forEach(button => {
        addPagePhoto(button, photo(button.dataset.photo, button.dataset.caption));
    });
    document.querySelectorAll('main img').forEach(img => {
        if (img.closest('[hidden], .person, #albumSlider, #bridePhotoGrid, .story-photos') || img.matches('.section-flower, .couple-cutout, [aria-hidden="true"]')) return;
        let button = img.closest('button');
        if (!button) {
            button = document.createElement('button'); button.type = 'button'; button.className = 'photo-frame';
            img.replaceWith(button); button.append(img);
        }
        button.setAttribute('aria-label', `Xem ảnh: ${img.alt}`);
        addPagePhoto(button, photo(img.getAttribute('src'), img.alt));
    });
    const footer = document.querySelector('body > footer');
    const footerButton = document.createElement('button');
    footerButton.type = 'button'; footerButton.className = 'footer-photo-hit';
    footerButton.setAttribute('aria-label', 'Xem ảnh Tài & Nhàn bên biển lúc chiều muộn');
    addPagePhoto(footerButton, photo('assets/photos/forever.jpg', 'Tài & Nhàn · Cùng nhau đến cuối ngày'));
    footer.prepend(footerButton); groups.set('page', pagePhotos);

    const viewer = document.querySelector('#lightbox');
    const image = document.querySelector('#lightboxImage');
    const caption = document.querySelector('#lightboxCaption');
    const count = document.querySelector('#lightboxCount');
    const thumbnails = document.querySelector('#lightboxThumbnails');
    const close = viewer.querySelector('.lightbox-close');
    viewer.inert = true; viewer.setAttribute('aria-hidden', 'true');
    let current = [], currentIndex = 0, returnFocus, background = [], hadLock = false;

    function showPhoto(index) {
        currentIndex = (index + current.length) % current.length;
        const selected = current[currentIndex];
        image.src = selected.src; image.alt = selected.caption; caption.textContent = selected.caption;
        count.textContent = `${pad(currentIndex + 1)} / ${pad(current.length)}`;
        [...thumbnails.children].forEach((button, position) => {
            button.setAttribute('aria-current', position === currentIndex ? 'true' : 'false');
        });
        const active = thumbnails.children[currentIndex];
        thumbnails.scrollTo({ left:active.offsetLeft - thumbnails.clientWidth / 2 + active.clientWidth / 2, behavior:motion.matches ? 'instant' : 'smooth' });
    }
    function openViewer(group, index, origin) {
        current = groups.get(group);
        if (!current?.length) return;
        returnFocus = origin; hadLock = document.body.classList.contains('lock');
        thumbnails.replaceChildren();
        current.forEach((entry, position) => {
            const button = document.createElement('button'); button.type = 'button';
            button.setAttribute('aria-label', `Xem ảnh ${position + 1}: ${entry.caption}`);
            const thumb = document.createElement('img');
            thumb.src = entry.thumbnail; thumb.alt = ''; thumb.loading = 'lazy'; thumb.decoding = 'async';
            button.append(thumb); button.addEventListener('click', () => showPhoto(position)); thumbnails.append(button);
        });
        viewer.inert = false; viewer.classList.add('open'); viewer.setAttribute('aria-hidden', 'false');
        document.body.classList.add('lock');
        background = [...document.body.children].filter(element => element !== viewer && !element.matches('script, audio'))
            .map(element => ({ element, inert:element.inert }));
        background.forEach(({ element }) => { element.inert = true; });
        showPhoto(index); close.focus({ preventScroll:true });
    }
    function closeViewer() {
        if (!viewer.classList.contains('open')) return;
        viewer.classList.remove('open'); viewer.setAttribute('aria-hidden', 'true'); viewer.inert = true;
        background.forEach(({ element, inert }) => { element.inert = inert; }); background = [];
        if (!hadLock) document.body.classList.remove('lock');
        returnFocus?.focus({ preventScroll:true });
    }
    let suppressClickUntil = 0;
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-photo-group]');
        if (!button || performance.now() < suppressClickUntil) return;
        openViewer(button.dataset.photoGroup, Number(button.dataset.photoIndex), button);
    });
    close.addEventListener('click', closeViewer);
    viewer.querySelector('.lightbox-prev').addEventListener('click', () => showPhoto(currentIndex - 1));
    viewer.querySelector('.lightbox-next').addEventListener('click', () => showPhoto(currentIndex + 1));
    viewer.addEventListener('click', event => { if (event.target === viewer) closeViewer(); });
    document.addEventListener('keydown', event => {
        if (!viewer.classList.contains('open')) return;
        if (event.key === 'Escape') { event.preventDefault(); closeViewer(); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); showPhoto(currentIndex - 1); }
        if (event.key === 'ArrowRight') { event.preventDefault(); showPhoto(currentIndex + 1); }
        if (event.key === 'Tab') {
            const buttons = [...viewer.querySelectorAll('button')];
            const first = buttons[0], last = buttons.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    let swipe;
    image.addEventListener('pointerdown', event => { swipe = { x:event.clientX, y:event.clientY }; });
    image.addEventListener('pointerup', event => {
        if (!swipe) return;
        const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y; swipe = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) showPhoto(currentIndex + (dx < 0 ? 1 : -1));
    });
    image.addEventListener('pointercancel', () => { swipe = null; });
    image.draggable = false;

    // Move at a constant pixel speed; duplicated sequences make the loop seamless.
    const pauseButton = document.querySelector('#albumAutoplay');
    let animation, distance = 0, duration = 1, visible = false, paused = motion.matches, hovering = false, dragging = null;
    function syncPlayback() {
        const blocked = paused || !visible || hovering || dragging || document.hidden ||
            document.body.classList.contains('lock') || slider.contains(document.activeElement);
        if (blocked) animation?.pause(); else animation?.play();
        pauseButton.textContent = paused ? 'Phát album' : 'Tạm dừng album';
        pauseButton.setAttribute('aria-pressed', String(paused));
        slider.dataset.playback = blocked ? 'paused' : 'running';
    }
    function buildAnimation() {
        const progress = animation ? ((animation.currentTime || 0) % duration) / duration : 0;
        animation?.cancel(); distance = sequence.getBoundingClientRect().width;
        if (!distance) return;
        duration = distance / 32 * 1000;
        animation = track.animate([{ transform:'translateX(0)' }, { transform:`translateX(-${distance}px)` }],
            { duration, iterations:Infinity, easing:'linear' });
        animation.currentTime = progress * duration; syncPlayback();
    }
    const advance = direction => {
        if (!animation) return;
        const step = originals[0].offsetWidth + 14;
        animation.currentTime = (((animation.currentTime || 0) + direction * step / 32 * 1000) % duration + duration) % duration;
    };
    new ResizeObserver(buildAnimation).observe(sequence);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; syncPlayback(); }, { threshold:.05 }).observe(slider);
    new MutationObserver(syncPlayback).observe(document.body, { attributes:true, attributeFilter:['class'] });
    document.addEventListener('visibilitychange', syncPlayback);
    motion.addEventListener('change', () => { paused = motion.matches; syncPlayback(); });
    pauseButton.addEventListener('click', () => { paused = !paused; syncPlayback(); });
    document.querySelector('#albumPrev').addEventListener('click', () => advance(-1));
    document.querySelector('#albumNext').addEventListener('click', () => advance(1));
    slider.addEventListener('mouseenter', event => { if (matchMedia('(hover: hover)').matches) { hovering = true; syncPlayback(); } });
    slider.addEventListener('mouseleave', () => { hovering = false; syncPlayback(); });
    slider.addEventListener('focusin', syncPlayback);
    slider.addEventListener('focusout', () => requestAnimationFrame(syncPlayback));
    slider.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); advance(event.key === 'ArrowRight' ? 1 : -1); }
    });
    slider.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        dragging = { id:event.pointerId, startX:event.clientX, startY:event.clientY, time:animation?.currentTime || 0, moved:false };
        syncPlayback();
    });
    window.addEventListener('pointermove', event => {
        if (!dragging || event.pointerId !== dragging.id || !animation) return;
        const dx = event.clientX - dragging.startX, dy = event.clientY - dragging.startY;
        if (!dragging.moved && (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy))) return;
        dragging.moved = true; suppressClickUntil = performance.now() + 400;
        animation.currentTime = (((dragging.time - dx / 32 * 1000) % duration) + duration) % duration;
    }, { passive:true });
    const endDrag = event => {
        if (!dragging || event.pointerId !== dragging.id) return;
        if (dragging.moved) suppressClickUntil = performance.now() + 400;
        dragging = null; syncPlayback();
    };
    window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
    slider.addEventListener('dragstart', event => event.preventDefault());
    buildAnimation();
})();
