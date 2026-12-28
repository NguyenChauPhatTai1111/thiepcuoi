// Copyright signature: Phát Tài (Xòi) Dev
// Reading progress stays aligned with the page, including late-loading images.
const readingProgressFill = document.querySelector('#readingProgressFill');
let readingProgressFrame = 0;
function updateReadingProgress() {
    readingProgressFrame = 0;
    const page = document.scrollingElement || document.documentElement;
    const distance = page.scrollHeight - page.clientHeight;
    const progress = distance > 0 ? Math.min(1, Math.max(0, page.scrollTop / distance)) : 0;
    readingProgressFill.style.transform = 'scaleX(' + progress + ')';
}
function scheduleReadingProgress() {
    if (!readingProgressFrame) readingProgressFrame = requestAnimationFrame(updateReadingProgress);
}
window.addEventListener('scroll', scheduleReadingProgress, { passive: true });
window.addEventListener('resize', scheduleReadingProgress);
window.addEventListener('pageshow', scheduleReadingProgress);
new ResizeObserver(scheduleReadingProgress).observe(document.body);
updateReadingProgress();

// Continuous album and the shared photograph viewer live in photo-experience.js.

const cover = document.querySelector('#cover');
const loaderStarted = performance.now();
function dismissLoader() {
    setTimeout(() => document.querySelector('.loader').classList.add('hide'), Math.max(0, 1200 - (performance.now() - loaderStarted)));
}
addEventListener('load', dismissLoader, { once:true });
// Keep the invitation usable when an external font or resource loads slowly.
setTimeout(dismissLoader, 8000);
const openingMotion = matchMedia('(prefers-reduced-motion: reduce)');
const openButton = document.querySelector('#open');
const skipOpening = document.querySelector('#skipOpening');
const openingStatus = document.querySelector('#openingStatus');
const invitationBackground = [...document.body.children].filter(element =>
    element !== cover && !element.matches('.loader, script, audio'));
const backgroundInert = invitationBackground.map(element => element.inert);
invitationBackground.forEach(element => { element.inert = true; });
let openingStarted = false;
let openingFinished = false;
let openingTimer;
function finishInvitationOpening() {
    if (!openingStarted || openingFinished) return;
    openingFinished = true;
    clearTimeout(openingTimer);
    cover.classList.add('open');
    cover.inert = true;
    window.scrollTo({ top: 0, behavior: 'instant' });
    invitationBackground.forEach((element, index) => { element.inert = backgroundInert[index]; });
    document.body.classList.remove('lock');
    document.body.classList.add('invite-opened');
    const hero = document.querySelector('.hero');
    hero.setAttribute('tabindex', '-1');
    hero.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('invitation:opened'));
    setTimeout(() => {
        cover.remove();
    }, openingMotion.matches ? 80 : 750);
}
openButton.addEventListener('click', () => {
    if (openingStarted) return;
    openingStarted = true;
    openButton.disabled = true;
    cover.classList.add('is-opening');
    openingStatus.textContent = 'Mời bạn cùng chung vui…';
    const animate = !openingMotion.matches && cover.querySelector('.welcome-photo img')?.naturalWidth;
    openingTimer = setTimeout(finishInvitationOpening, openingMotion.matches ? 0 : animate ? 1550 : 180);
    if (animate) document.dispatchEvent(new CustomEvent('invitation:opening'));
});
skipOpening.addEventListener('click', finishInvitationOpening);
openingMotion.addEventListener('change', () => { if (openingMotion.matches) finishInvitationOpening(); });
const wedding = new Date(document.querySelector('.countdown').dataset.weddingDate); function tick() { let d = Math.max(0, wedding - new Date()), v = [Math.floor(d / 864e5), Math.floor(d / 36e5) % 24, Math.floor(d / 6e4) % 60, Math.floor(d / 1e3) % 60];['days', 'hours', 'mins', 'secs'].forEach((x, i) => document.querySelector('#' + x).textContent = String(v[i]).padStart(i ? 2 : 3, '0')) } tick(); setInterval(tick, 1000);

document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
            const original = button.textContent;
            try {
                await navigator.clipboard.writeText(button.dataset.copy);
                button.textContent = 'Đã sao chép ✓';
            } catch {
                button.textContent = button.dataset.copy;
            }
            setTimeout(() => button.textContent = original, 2500);
        }));

const groomVoice = document.querySelector('#groomVoice');
        const groomVoiceButton = document.querySelector('#groomVoiceButton');
        const groomVoicePlayer = document.querySelector('#groomVoicePlayer');
        const groomVoiceTime = document.querySelector('#groomVoiceTime');
        function formatAudioTime(seconds) {
            if (!Number.isFinite(seconds)) return '00:00';
            return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
        }
        if (groomVoice && groomVoiceButton && groomVoicePlayer && groomVoiceTime) {
        groomVoiceButton.addEventListener('click', () => {
            if (groomVoice.paused) {
                if ('speechSynthesis' in window) speechSynthesis.cancel();
                setMusicVolume(8); groomVoice.play();
            } else {
                groomVoice.pause(); setMusicVolume(100);
            }
        });
        groomVoice.addEventListener('play', () => { groomVoicePlayer.classList.add('playing'); groomVoiceButton.textContent = 'Ⅱ'; });
        groomVoice.addEventListener('pause', () => { groomVoicePlayer.classList.remove('playing'); groomVoiceButton.textContent = '▶'; });
        groomVoice.addEventListener('timeupdate', () => groomVoiceTime.textContent = `${formatAudioTime(groomVoice.currentTime)} / ${formatAudioTime(groomVoice.duration)}`);
        groomVoice.addEventListener('ended', () => { setMusicVolume(100); groomVoice.currentTime = 0; });
        }

const scratchCard = document.querySelector('#scratchCard');
const scratchCanvas = document.querySelector('#scratchCanvas');
if (scratchCard && scratchCanvas) {
    const scratchContext = scratchCanvas.getContext('2d', { willReadFrequently: true });
    let scratching = false;
    let scratchMoves = 0;
    let scratchRevealed = false;

    function paintScratchCover() {
        if (scratchRevealed) return;
        const rect = scratchCard.getBoundingClientRect();
        const ratio = Math.min(devicePixelRatio || 1, 2);
        scratchCanvas.width = Math.round(rect.width * ratio);
        scratchCanvas.height = Math.round(rect.height * ratio);
        scratchContext.setTransform(ratio, 0, 0, ratio, 0, 0);
        const gradient = scratchContext.createLinearGradient(0, 0, rect.width, rect.height);
        gradient.addColorStop(0, '#ead6b9'); gradient.addColorStop(.5, '#f7ebd9'); gradient.addColorStop(1, '#d9bc94');
        scratchContext.globalCompositeOperation = 'source-over';
        scratchContext.fillStyle = gradient; scratchContext.fillRect(0, 0, rect.width, rect.height);
        scratchContext.fillStyle = 'rgba(255,255,255,.16)';
        for (let i = 0; i < 130; i++) {
            scratchContext.beginPath(); scratchContext.arc(Math.random()*rect.width,Math.random()*rect.height,Math.random()*2.2,0,Math.PI*2); scratchContext.fill();
        }
        scratchContext.fillStyle = '#654c35'; scratchContext.textAlign = 'center';
        scratchContext.font = `italic ${Math.min(42, rect.width/16)}px Lora, Georgia, serif`;
        scratchContext.fillText('Một lời hẹn ước dành cho bạn', rect.width/2, rect.height/2);
        scratchContext.font = '500 12px "Be Vietnam Pro", Arial, sans-serif';
        scratchContext.fillText('CHẠM VÀ CÀO ĐỂ KHÁM PHÁ', rect.width/2, rect.height/2 + 38);
    }

    function scratchAt(event) {
        if (!scratching || scratchRevealed) return;
        const rect = scratchCanvas.getBoundingClientRect();
        const point = event.touches ? event.touches[0] : event;
        const x = point.clientX - rect.left, y = point.clientY - rect.top;
        scratchContext.globalCompositeOperation = 'destination-out';
        scratchContext.beginPath(); scratchContext.arc(x, y, innerWidth < 700 ? 34 : 44, 0, Math.PI*2); scratchContext.fill();
        scratchMoves++;
        if (scratchMoves % 9 === 0) checkScratchProgress();
    }

    function checkScratchProgress() {
        const pixels = scratchContext.getImageData(0,0,scratchCanvas.width,scratchCanvas.height).data;
        let clear = 0;
        for (let i = 3; i < pixels.length; i += 64) if (pixels[i] === 0) clear++;
        if (clear / (pixels.length / 64) > .38) {
            scratchRevealed = true; scratching = false; scratchCard.classList.add('revealed');
            const box = scratchCard.getBoundingClientRect();
            burstHearts(box.left + box.width/2, box.top + box.height/2, 22);
        }
    }
    scratchCanvas.addEventListener('pointerdown', event => { scratching=true;scratchCard.classList.add('scratching');scratchCanvas.setPointerCapture(event.pointerId);scratchAt(event); });
    scratchCanvas.addEventListener('pointermove', scratchAt);
    scratchCanvas.addEventListener('pointerup', () => { scratching=false;checkScratchProgress(); });
    scratchCanvas.addEventListener('pointercancel', () => scratching=false);
    addEventListener('resize', paintScratchCover);
    document.fonts.ready.then(paintScratchCover);
}

// Add the real QR image path and bank details here when available.
const weddingGifts = {
    groom: {
        name: 'Nguyễn Châu Phát Tài',
        label: 'Một lời cảm ơn từ chú rể',
        thanks: 'Tài cảm ơn bạn đã dành tình cảm cho hai đứa trong ngày đặc biệt này. Món quà và những lời chúc của bạn sẽ là một kỷ niệm thật ấm áp trên chặng đường chúng mình cùng nhau bước tới.',
        signature: 'Thân mến, Phát Tài',
        qr: '', bank: '', account: ''
    },
    bride: {
        name: 'Đặng Mỹ Nhàn',
        label: 'Một lời cảm ơn từ cô dâu',
        thanks: 'Nhàn cảm ơn bạn vì đã yêu thương và chung vui cùng chúng mình. Nhàn trân quý từng lời chúc, từng món quà và cả sự hiện diện của bạn trong ngày hạnh phúc này.',
        signature: 'Thương mến, Mỹ Nhàn',
        qr: '', bank: '', account: ''
    }
};
const giftDialog = document.querySelector('#giftDialog');
const giftCopy = document.querySelector('#giftCopy');
const giftCopyStatus = document.querySelector('#giftCopyStatus');
const giftQrImage = document.querySelector('#giftQrImage');
let selectedGift = null;
let giftOpener = null;
let giftWasLocked = false;
let giftSession = 0;

document.querySelectorAll('[data-gift]').forEach(button => {
    button.addEventListener('click', () => {
        selectedGift = weddingGifts[button.dataset.gift];
        giftSession++;
        giftOpener = button;
        giftWasLocked = document.body.classList.contains('lock');
        document.dispatchEvent(new Event('invitation:pause-scroll'));
        document.querySelector('#giftDialogTitle').textContent = selectedGift.name;
        document.querySelector('#giftDialogLabel').textContent = selectedGift.label;
        document.querySelector('#giftThanks').textContent = selectedGift.thanks;
        document.querySelector('#giftSignature').textContent = selectedGift.signature;
        giftQrImage.hidden = !selectedGift.qr;
        giftQrImage.alt = 'Mã QR nhận quà cưới của ' + selectedGift.name;
        if (selectedGift.qr) giftQrImage.src = selectedGift.qr;
        else giftQrImage.removeAttribute('src');
        document.querySelector('#giftQrPending').hidden = !!selectedGift.qr;
        const bankInfo = document.querySelector('#giftBankInfo');
        bankInfo.replaceChildren();
        bankInfo.hidden = !selectedGift.account;
        if (selectedGift.account) {
            const account = document.createElement('strong');
            account.textContent = selectedGift.account;
            bankInfo.append(selectedGift.bank, account, selectedGift.name);
        }
        giftCopy.hidden = !selectedGift.account;
        giftCopy.disabled = false;
        giftCopyStatus.textContent = '';
        giftDialog.showModal();
        document.body.classList.add('lock');
    });
});
giftQrImage.addEventListener('error', () => {
    giftQrImage.hidden = true;
    document.querySelector('#giftQrPending').hidden = false;
});
document.querySelector('.gift-dialog-close').addEventListener('click', () => giftDialog.close());
giftDialog.addEventListener('click', event => {
    const rect = giftDialog.getBoundingClientRect();
    if (event.target === giftDialog &&
        (event.clientX < rect.left || event.clientX > rect.right ||
         event.clientY < rect.top || event.clientY > rect.bottom)) giftDialog.close();
});
giftDialog.addEventListener('close', () => {
    giftSession++;
    if (!giftWasLocked) document.body.classList.remove('lock');
    giftOpener?.focus({ preventScroll: true });
});
giftCopy.addEventListener('click', async () => {
    if (!selectedGift?.account) return;
    const session = giftSession;
    giftCopy.disabled = true;
    try {
        await navigator.clipboard.writeText(selectedGift.account);
        if (session === giftSession) giftCopyStatus.textContent = 'Đã sao chép số tài khoản ♡';
    } catch {
        if (session === giftSession) giftCopyStatus.textContent = 'Bạn có thể nhấn giữ số tài khoản phía trên để sao chép.';
    } finally {
        if (session === giftSession) giftCopy.disabled = false;
    }
});
