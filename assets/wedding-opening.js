(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const cover = document.querySelector('#cover');
    const hero = document.querySelector('.hero');
    let scene, layer;

    // Keep the original photo's crop until the arch expands to the hero's bounds.
    function expandPhoto() {
        const photo = cover.querySelector('.welcome-photo img');
        const frame = photo.getBoundingClientRect();
        const target = hero.querySelector('.hero-bg');
        const width = target.offsetWidth, height = target.offsetHeight;
        const [x,y] = getComputedStyle(target).backgroundPosition.split(',').at(-1).trim().split(' ').map(parseFloat);
        const ratio = photo.naturalWidth / photo.naturalHeight;
        const start = Math.max(frame.width, frame.height * ratio);
        const end = Math.max(width, height * ratio);
        const image = photo.cloneNode();
        image.style.cssText = 'position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;pointer-events:none';
        image.style.width = end + 'px';
        image.style.height = end / ratio + 'px';
        const mask = document.createElement('div');
        mask.style.cssText = 'position:absolute;inset:0;overflow:hidden';
        mask.append(image);
        layer.append(mask);
        const timing = { duration:1550, easing:'cubic-bezier(.45,0,.15,1)', fill:'both' };
        const radius = frame.width / 2;
        mask.animate([
            {clipPath:'inset(' + [frame.top,innerWidth-frame.right,innerHeight-frame.bottom,frame.left].join('px ') + 'px round '+radius+'px '+radius+'px 3px 3px)'},
            {clipPath:'inset(0px 0px 0px 0px round 0px 0px 0px 0px)'}
        ],timing);
        image.animate([
            {transform:'translate('+(frame.left+(frame.width-start)*.51)+'px,'+(frame.top+(frame.height-start/ratio)/2)+'px) scale('+start/end+')'},
            {transform:'translate('+((width-end)*x/100)+'px,'+((height-end/ratio)*y/100)+'px) scale(1)'}
        ],timing);
        cover.querySelector('.cover-card').animate([{opacity:1},{opacity:0}],{duration:420,fill:'both'});
    }

    function blossomBurst() {
        const colors = ['#f2a397','#ffddd2','#fff8e9','#e78486'];
        const count = innerWidth < 700 ? 34 : 52;
        for (let i=0; i<count; i++) {
            const side = i%2 ? 1 : -1;
            const flower = document.createElement('span');
            const size = 9 + Math.random()*15;
            const color = colors[i%colors.length];
            flower.style.cssText = 'position:absolute;left:50%;top:90%;width:'+size+'px;height:'+size+'px';
            if (i%5 === 0) {
                flower.innerHTML = '<svg viewBox="0 0 40 40" width="100%" height="100%">'+
                    Array.from({length:5},(_,j)=>'<ellipse transform="rotate('+j*72+' 20 20)" cx="20" cy="11" rx="7" ry="10" fill="'+color+'" stroke="#fff3dd" stroke-width=".7"/>').join('')+
                    '<circle cx="20" cy="20" r="4" fill="#e2aa56"/></svg>';
            } else {
                flower.style.borderRadius = '90% 12% 80% 20%';
                flower.style.background = 'linear-gradient(135deg,#fff7e6,'+color+' 60%,#bd635d)';
            }
            layer.append(flower);
            const launch = .32 + Math.random()*.18;
            const drift = .15 + Math.random()*.38;
            const lift = .59 + Math.random()*.37;
            const frames = Array.from({length:21},(_,n)=>{
                const t = n/20;
                const dx = side*(launch-drift*t+.03*Math.sin(8*t+i))*innerWidth;
                const dy = -4*lift*t*(1-t)*innerHeight;
                const nearFaces = dy < -.4*innerHeight && dy > -.66*innerHeight;
                const alpha = nearFaces && Math.abs(dx) > .14*innerWidth ? .24 : 1;
                return {transform:'translate('+dx+'px,'+dy+'px) rotate('+(side*t*420+i*57)+'deg) rotateX('+(t*510+i*21)+'deg)', opacity:Math.min(alpha,t*10,(1-t)*5)};
            });
            flower.animate(frames,{duration:1550+Math.random()*410,delay:100+Math.random()*260,fill:'both'});
        }
    }

    document.addEventListener('invitation:opening',()=>{
        if (motion.matches || !cover.animate) return;
        layer = document.createElement('div');
        layer.setAttribute('aria-hidden','true');
        layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:50';
        cover.append(layer);
        expandPhoto();
        blossomBurst();
        scene = import('./love-archers.js?v=2').then(module=>module.prepare(hero)).catch(()=>null);
    },{once:true});

    document.addEventListener('invitation:opened',async ()=>{
        const show = await scene;
        if (show) show(motion);
    },{once:true});
    motion.addEventListener('change',()=>{ if (motion.matches) layer?.remove(); });
})();
