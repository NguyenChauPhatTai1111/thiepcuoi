import * as T from './three/three.module.min.js';

const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => 1-(1-clamp(t))**3;
const vec = (x,y,z=0)=>new T.Vector3(x,y,z);

// Cache one wingbeat while WebGL is still drawing the opening scene.
function companions() {
    const count=12, size=160;
    const flock=document.createElement('div');
    flock.className='love-companions';
    flock.setAttribute('aria-hidden','true');
    const strips=[-1,1].map(side=>{
        const box=document.createElement('div');
        const strip=document.createElement('canvas');
        strip.width=size*count;
        strip.height=size;
        box.append(strip);
        flock.append(box);
        return {side,box,strip,ctx:strip.getContext('2d')};
    });
    let frames=0;
    function capture(source,phase) {
        if (frames>=count || phase<frames/count) return;
        const crop=source.height*.92;
        for(const {side,ctx} of strips) {
            const center=source.width*(.5+side*.32);
            ctx.drawImage(source,center-crop/2,0,crop,crop,frames*size,0,size,size);
        }
        frames++;
    }
    function follow(motion) {
        if (!frames || motion.matches) return;
        document.body.append(flock);
        for (const {side,box,strip} of strips) {
            strip.style.width=count*100+'%';
            strip.animate([{transform:'translateX(0)'},{transform:'translateX(-'+100*frames/count+'%)'}],
                {duration:940,iterations:Infinity,easing:'steps('+frames+',end)'});
            box.animate([{transform:'translateY(-4px) rotate('+side*4+'deg)'},{transform:'translateY(5px) rotate('+(-side*4)+'deg)'}],
                {duration:1500,delay:side*280,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
        }
        flock.animate([{opacity:0},{opacity:1}],{duration:360});
        motion.addEventListener('change',()=>flock.remove(),{once:true});
    }
    return {capture,follow};
}

export function prepare(hero) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2',{alpha:true,antialias:true});
    if (!context) return null;
    const renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-5,5,1.9,-1.9,.1,40);
    camera.position.z = 12;
    const sun = new T.DirectionalLight(0xffecd6,2.25);
    sun.position.set(-4,6,5);
    const rim = new T.DirectionalLight(0xffdfaa,3);
    rim.position.set(1,4,-4);
    scene.add(sun,rim,new T.HemisphereLight(0xfff9f5,0xffc4ae,1.9));

    const sphere = new T.SphereGeometry(1,20,14);
    const paint = (color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.42});
    const cream=paint(0xfffaf1), skin=paint(0xffba91), blush=paint(0xf57e78);
    const gold=paint(0xf5ac37,.34), rose=paint(0xdc3851,.14), ink=paint(0x301b22);
    const hair=[paint(0xa05022),paint(0xef9d3d)];
    const heart = new T.Shape();
    heart.moveTo(0,-.87);
    heart.bezierCurveTo(-.24,-.57,-1.04,-.12,-.92,.46);
    heart.bezierCurveTo(-.81,1.02,-.22,.99,0,.57);
    heart.bezierCurveTo(.22,.99,.81,1.02,.92,.46);
    heart.bezierCurveTo(1.04,-.12,.24,-.57,0,-.87);
    const gem = new T.ExtrudeGeometry(heart,{depth:.16,bevelSegments:5,bevelSize:.11,bevelThickness:.16});
    gem.center();

    function part(parent,geometry,material,x=0,y=0,z=0) {
        const mesh = new T.Mesh(geometry,material);
        mesh.position.set(x,y,z);
        parent.add(mesh);
        return mesh;
    }
    function oval(parent,mat,x,y,z,w,h=w,d=w,roll=0) {
        const mesh=part(parent,sphere,mat,x,y,z);
        mesh.scale.set(w,h,d);
        mesh.rotation.z=roll;
        return mesh;
    }
    function arc(parent,mat,points,radius) {
        return part(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),24,radius,7,false),mat);
    }
    const rod = new T.CylinderGeometry(1,1,1,10);
    const up=vec(0,1);
    function join(mesh,a,b,radius) {
        mesh.position.lerpVectors(a,b,.5);
        mesh.scale.set(radius,a.distanceTo(b),radius);
        mesh.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
    }
    function archer(index) {
        const root=new T.Group(), head=new T.Group(), wing=new T.Group();
        scene.add(root);
        root.add(head,wing);
        root.scale.x=index ? -1 : 1;
        head.position.set(-.12,.51,0);
        head.rotation.y=.39;
        const curls=hair[index];
        oval(head,skin,0,0,0,.57,.55,.54);
        oval(head,curls,-.04,.18,-.14,.61,.54,.56);
        for (let i=-3;i<=3;i++) {
            const a=i*.48;
            oval(head,curls,.5*Math.sin(a),.14+.33*Math.cos(a),.37*Math.cos(a),.19,.18,.2);
        }
        oval(head,curls,.04,.66,.14,.19);
        for(const sign of [-1,1]) {
            oval(head,skin,sign*.53,-.04,0,.1,.13,.08);
            oval(head,ink,sign*.205,-.04,.503,.049,.074,.034);
            oval(head,cream,sign*.205+.014,-.015,.535,.015);
            oval(head,blush,sign*.31,-.15,.419,.079,.043,.027).rotation.y=sign*.62;
        }
        arc(head,ink,[vec(-.075,-.186,.512),vec(0,-.22,.505),vec(.075,-.186,.512)],.012);
        const halo=part(head,new T.TorusGeometry(.51,.036,10,48),gold,0,.97,0);
        halo.rotation.x=1.32;
        wing.position.set(-.45,-.23,-.23);
        for(let j=0;j<5;j++) {
            oval(wing,cream,-.45+j*.06,.34-j*.145,-j*.025,.13,.65-j*.065,.105,.84+j*.19);
        }
        oval(wing,cream,-.18,0,.04,.29,.22,.15);
        oval(root,cream,-.31,-.36,0,.37,.49,.34,-.55);
        oval(root,gold,-.39,-.5,0,.384,.052,.346,-.55);
        for(const sign of [-1,1]) {
            const y=-.82+sign*.105;
            oval(root,skin,-.71,y,sign*.15,.14,.28,.13,-.84);
            oval(root,skin,-.94,y-.09,sign*.15,.13,.17,.12,-.4);
        }

        const bow=vec(.83,-.23,.39);
        const tips=[vec(.55,.49,.39),vec(.55,-.95,.39)];
        arc(root,gold,[tips[0],vec(.79,.2,.39),bow,vec(.79,-.66,.39),tips[1]],.045);
        const strings=tips.map(()=>part(root,rod,cream));
        const arm=part(root,rod,skin);
        join(arm,vec(-.09,-.26,-.05),bow,.095);
        oval(root,skin,.83,-.23,.39,.126);
        const hand=oval(root,skin,0,0,.51,.13);
        const elbow=vec(-.42,-.37,.38);
        const forearm=part(root,rod,skin);
        oval(root,skin,elbow.x,elbow.y,elbow.z,.106);
        const arrow=new T.Group();
        root.add(arrow);
        join(part(arrow,rod,gold),vec(0,0),vec(1.21,0),.029);
        const tip=part(arrow,gem,rose,1.22);
        tip.scale.setScalar(.137);
        tip.rotation.z=Math.PI/2;

        return (t,span)=>{
            const distance=span*.64;
            const draw=ease((t-.55)/.81);
            const flight=clamp((t-1.55)/.46);
            const lift=.09*Math.sin(t*4)*(1-draw);
            root.position.set((index?1:-1)*(distance+(1-ease(t/.8))*span),lift+.21*ease((t-2)/.6),0);
            wing.rotation.z=.32*Math.sin(t*10+index*.45);
            wing.rotation.y=.36*Math.cos(t*10);
            head.rotation.z=.08*Math.sin(t*3);
            const pull=.39-.61*draw+.61*ease(flight*5);
            const nock=vec(pull,bow.y,.48);
            hand.position.x=pull;
            hand.position.y=bow.y;
            join(forearm,elbow,hand.position,.101);
            tips.forEach((point,i)=>join(strings[i],point,nock,.013));
            arrow.visible=flight<1;
            arrow.position.set(.39-.61*draw+flight*(distance-1),bow.y+.12*Math.sin(flight*Math.PI),.56);
        };
    }

    const pair=[archer(0),archer(1)];
    const ruby=part(scene,gem,rose,0,-.23,.65);
    const sparks=Array.from({length:12},()=>oval(scene,gold,0,0,0,.05));
    canvas.setAttribute('aria-hidden','true');
    canvas.className='love-archers';
    canvas.style.cssText='position:fixed;z-index:3;top:6%;left:50%;transform:translateX(-50%);pointer-events:none';
    let span;
    function resize() {
        const width=Math.min(hero.clientWidth,780);
        const height=Math.min(width*.34,hero.clientHeight*.22,210);
        renderer.setSize(width,height);
        span=1.9*width/height;
        camera.left=-span;
        camera.right=span;
        camera.updateProjectionMatrix();
    }
    function dispose() {
        canvas.remove();
        window.removeEventListener('resize',resize);
        const resources=new Set();
        scene.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}});
        resources.forEach(r=>r.dispose());
        renderer.dispose();
    }
    return motion=>{
        if(motion.matches) return dispose();
        const followers=companions();
        resize();
        document.body.append(canvas);
        window.addEventListener('resize',resize);
        const start=performance.now();
        let pausedAt=0, pauseTime=0;
        function visibility() {
            if(document.hidden) pausedAt=performance.now();
            else if(pausedAt) {
                pauseTime+=performance.now()-pausedAt;
                pausedAt=0;
            }
        }
        document.addEventListener('visibilitychange',visibility);
        function frame(now) {
            const t=(now-start-pauseTime)/1000;
            if(motion.matches || t>=3.65) document.removeEventListener('visibilitychange',visibility);
            if(motion.matches) return dispose();
            if(t>=3.65) {
                followers.follow(motion);
                return dispose();
            }
            pair.forEach(move=>move(t,span));
            const hit=clamp((t-2)/.82);
            ruby.visible=hit>0;
            ruby.scale.setScalar(.68*ease(hit*3)*(1+.18*Math.sin(8*hit)));
            ruby.rotation.y=.48*Math.sin((t-2)*4);
            sparks.forEach((spark,i)=>{
                const a=i*Math.PI/6;
                spark.position.set(1.65*ease(hit)*Math.cos(a),-.23+1.45*ease(hit)*Math.sin(a),.1);
                spark.scale.setScalar(.079*Math.sin(hit*Math.PI));
            });
            canvas.style.opacity=clamp((t-.12)*3)*clamp((3.65-t)*2);
            renderer.render(scene,camera);
            if(t>=2.9) followers.capture(canvas,(t-2.9)*10/(2*Math.PI));
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    };
}
