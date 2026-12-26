'use strict';
/* On-demand orthographic depth buffer. No remote model service or WebGL
   requirement. The normals are the analytic tangents of the rational surface. */
globalThis.StudyViewer=class {
  constructor(canvas,announce,leave){
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:true});
    this.announce=announce;
    this.leave=leave;
    this.mesh=null;
    this.style=0;
    this.cache=new Map();
    this.pending=null;
    this.rotation=null;
    this.active=false;
    this.moving=false;
    this.observer=new ResizeObserver(()=>this.requestDraw());
    this.observer.observe(canvas);
    canvas.addEventListener('keydown',e=>this.key(e));
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0)return;
      this.rotation={id:e.pointerId,x:e.clientX,y:e.clientY,a:this.azimuth,b:this.elevation};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      const r=this.rotation;
      if(r && e.pointerId===r.id){
        const scale=3.4/Math.min(canvas.clientWidth,canvas.clientHeight);
        this.azimuth=r.a-(e.clientX-r.x)*scale;
        this.elevation=r.b+(e.clientY-r.y)*scale;
        this.moving=true;
        this.requestDraw();
      }
    });
    const up=e=>{
      if(this.rotation?.id===e.pointerId){
        this.rotation=null;
        this.moving=false;
        this.requestDraw();
      }
    };
    for(const k of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(k,up);
    for(const el of document.querySelectorAll('.modes button'))el.addEventListener('click',()=>this.mode(Number(el.dataset.style)));
    document.getElementById('zoomout').addEventListener('click',()=>this.zoom(-1));
    document.getElementById('zoomin').addEventListener('click',()=>this.zoom(1));
    document.getElementById('reset').addEventListener('click',()=>this.reset());
  }
  open(name){
    this.active=true;
    this.name=name;
    if(!this.cache.has(name))this.cache.set(name,SillageGeometry.tessellate(SillageStudies.lattice[name]));
    this.mesh=this.cache.get(name);
    this.screen=new Float32Array(this.mesh.points.length);
    this.reset();
  }
  close(){
    this.active=false;
    this.rotation=null;
    this.moving=false;
  }
  zoom(dir){
    this.magnification=Math.min(2.4,Math.max(.7,this.magnification*1.18**dir));
    document.getElementById('zoomin').disabled=this.magnification>=2.4;
    document.getElementById('zoomout').disabled=this.magnification<=.7;
    this.requestDraw();
  }
  reset(){
    this.azimuth=this.name==='cove'?.408:-.362;
    this.elevation=.314;
    this.magnification=1;
    this.zoom(0);
    this.mode(0);
  }
  mode(n){
    this.style=n;
    for(const el of document.querySelectorAll('.modes button'))el.setAttribute('aria-pressed',String(Number(el.dataset.style)===n));
    this.announce(['Drag to rotate','Knot lines · drag to rotate','Section at y = 0 mm'][n]);
    this.requestDraw();
  }
  key(e){
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const step=e.shiftKey?.55:.16;
    switch(e.key){
      case 'ArrowLeft': this.azimuth+=step;break;
      case 'ArrowRight': this.azimuth-=step;break;
      case 'ArrowUp': this.elevation-=step;break;
      case 'ArrowDown': this.elevation+=step;break;
      case '+':case '=':this.zoom(1);break;
      case '-':this.zoom(-1);break;
      case 'r':case 'R':this.reset();break;
      case 'Escape':this.leave();break;
      default:return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.requestDraw();
  }
  requestDraw(){
    if(!this.active||this.pending!==null)return;
    this.pending=requestAnimationFrame(()=>{
      this.pending=null;
      if(this.active && this.canvas.clientWidth && this.canvas.clientHeight)this.draw();
    });
  }
  draw(){
    const el=this.canvas, W=el.clientWidth,H=el.clientHeight;
    const ratio=Math.min(Math.max(1.9,devicePixelRatio||1.0),2.3,Math.sqrt((this.moving?245000:2290000)/(W*H)));
    const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio));
    if(el.width!==w||el.height!==h||!this.buffer){
      el.width=w;el.height=h;
      this.buffer=this.ctx.createImageData(w,h);
      this.depth=new Float32Array(w*h);
    }
    const pixels=this.buffer.data,depth=this.depth;
    pixels.fill(0);depth.fill(-Infinity);
    const {points:p,indices:f,maxRadius}=this.mesh, v=this.screen;
    const c=Math.cos(this.azimuth),s=Math.sin(this.azimuth),a=Math.cos(this.elevation),b=Math.sin(this.elevation);
    const factor=Math.min(w*.83,h*(H<500?.74:.83))*.5*this.magnification/maxRadius;
    const warm=this.name==='braid';
    for(let i=0;i<p.length;i+=8){
      const x=p[i],y=p[i+1],z=p[i+2],z0=s*x-c*y;
      v[i]=w*.5+(c*x+s*y)*factor;
      v[i+1]=h*.5-(a*z-b*z0)*factor;
      v[i+2]=a*z0+b*z;
      const X=c*p[i+3]+s*p[i+4],Z0=s*p[i+3]-c*p[i+4];
      const Y=a*p[i+5]-b*Z0,Z=a*Z0+b*p[i+5];
      const diffuse=Math.max(0,-.55*X+.68*Y+.482*Z);
      const bounce=Math.max(0,.84*X-.46*Y+.27*Z);
      const rim=(1-Math.abs(Z))**3;
      const glint=Math.max(0,-.31*X+.393*Y+.866*Z)**(warm?23:9);
      const fill=.21+.66*diffuse+.18*bounce+.21*rim;
      const gloss=glint*(warm?126:31);
      v[i+3]=Math.min(255,(warm?210:245)*fill+gloss);
      v[i+4]=Math.min(255,(warm?138:227)*fill+gloss);
      v[i+5]=Math.min(255,(warm?100:201)*fill+gloss);
      v[i+6]=p[i+6];v[i+7]=p[i+7];
    }
    const mode=this.style;
    for(let t=0;t<f.length;t+=3){
      const i=f[t]*8,j=f[t+1]*8,k=f[t+2]*8;
      if(mode===2 && p[i+1]<0 && p[j+1]<0 && p[k+1]<0)continue;
      const x=v[i],y=v[i+1],bx=v[j],by=v[j+1],cx=v[k],cy=v[k+1];
      const area=(bx-x)*(cy-y)-(by-y)*(cx-x);
      if(Math.abs(area)<1e-8||(mode!==2&&area>0))continue;
      const loX=Math.max(0,Math.ceil(Math.min(x,bx,cx))),hiX=Math.min(w-1,Math.floor(Math.max(x,bx,cx)));
      const loY=Math.max(0,Math.ceil(Math.min(y,by,cy))),hiY=Math.min(h-1,Math.floor(Math.max(y,by,cy)));
      const dU=(cy-y)/area,dV=(y-by)/area;
      // Measure curve widths in screen pixels. Parameter-space widths alone
      // would disappear near silhouettes and swell toward the camera.
      let scaleU=0,scaleV=0;
      if(mode===1){
        const pxScale=channel=>{
          const b0=v[j+channel]-v[i+channel],c0=v[k+channel]-v[i+channel];
          return 1/Math.hypot(b0*dU+c0*dV,(c0*(bx-x)-b0*(cx-x))/area);
        };
        scaleU=pxScale(6);scaleV=pxScale(7);
      }
      for(let py=loY;py<=hiY;py++){
        let u=dU*(loX-x)-(cx-x)*(py-y)/area, q=dV*(loX-x)+(bx-x)*(py-y)/area;
        for(let px=loX;px<=hiX;px++,u+=dU,q+=dV){
          const l=1-u-q;
          if(u<-.00001||q<-.00001||l<-.00001)continue;
          const idx=py*w+px;
          const z=l*v[i+2]+u*v[j+2]+q*v[k+2];
          if(z<=depth[idx])continue;
          const cut=l*p[i+1]+u*p[j+1]+q*p[k+1];
          if(mode===2 && cut<0)continue;
          depth[idx]=z;
          let shade=area>0?.52:1;
          if(mode===1){
            const U=l*v[i+6]+u*v[j+6]+q*v[k+6],V=l*v[i+7]+u*v[j+7]+q*v[k+7];
            const edge=Math.min(Math.abs(U-Math.round(U))*scaleU,Math.abs(V-Math.round(V))*scaleV);
            shade*=.15+.85*Math.min(1,Math.max(0,edge+.5-ratio*.51));
          }
          const dest=idx*4;
          if(mode===2 && area>0){
            // Inside the retained half, the nearest crossing is an exit.
            // Draw the section at the intercept of this eye ray with Y=0.
            const X=(px-w*.5)/(factor*c),Z=((h*.5-py)/factor+b*s*X)/a;
            const hatch=(X-Z)/6.7;
            const ruled=Math.abs(hatch-Math.round(hatch))<.055;
            pixels[dest]=ruled?129:246;pixels[dest+1]=ruled?66:170;pixels[dest+2]=ruled?44:107;
          }else if(mode===2 && cut<Math.max(.7,1.9/factor)){
            pixels[dest]=254;pixels[dest+1]=140;pixels[dest+2]=62;
          }else{
            for(let d=0;d<3;d++)pixels[dest+d]=(l*v[i+3+d]+u*v[j+3+d]+q*v[k+3+d])*shade;
          }
          pixels[dest+3]=255;
        }
      }
    }
    this.ctx.putImageData(this.buffer,0,0);
  }
};
