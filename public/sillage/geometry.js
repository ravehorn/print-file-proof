'use strict';
/* The weights are already multiplied into X,Y,Z. Only the last division
   turns a homogeneous point back into millimetres. */
globalThis.SillageGeometry=(()=>{
  function basis(t){
    const x=t-Math.floor(t), y=1-x;
    return {start:Math.floor(t), b:[y*y*y/6,(4-6*x*x+3*x*x*x)/6,(1+3*x+3*x*x-3*x*x*x)/6,x*x*x/6],
      d:[-y*y/2,1.5*x*x-2*x,.5+x-1.5*x*x,x*x/2]};
  }
  function evaluate(h,u,v){
    const a=basis(u), b=basis(v), r=[0,0,0,0], p=[0,0,0,0], q=[0,0,0,0];
    const nu=h.length,nv=h[0].length;
    for(let i=0;i<4;i++){
      const row=h[((a.start+i)%nu+nu)%nu];
      for(let j=0;j<4;j++){
        const s=row[((b.start+j)%nv+nv)%nv],k=a.b[i]*b.b[j],l=a.d[i]*b.b[j],m=a.b[i]*b.d[j];
        for(let d=0;d<4;d++){
          r[d]+=k*s[d]; p[d]+=l*s[d]; q[d]+=m*s[d];
        }
      }
    }
    if(!(r[3]>0))throw Error('Nonpositive NURBS weight');
    for(let d=0;d<3;d++){
      r[d]/=r[3];
      p[d]=(p[d]-p[3]*r[d])/r[3];
      q[d]=(q[d]-q[3]*r[d])/r[3];
    }
    const a0=p[1]*q[2]-p[2]*q[1],a1=p[2]*q[0]-p[0]*q[2],a2=p[0]*q[1]-p[1]*q[0];
    const length=Math.hypot(a0,a1,a2);
    if(!(length>1e-8)) throw Error('Singular sample');
    return [r[0],r[1],r[2],a0/length,a1/length,a2/length,u,v];
  }
  function tessellate(h,stepsU=7,stepsV=7){
    const U=h.length*stepsU,V=h[0].length*stepsV;
    const points=new Float32Array((U+1)*(V+1)*8), indices=new Uint32Array(6*U*V);
    let at=0,maxRadius=0;
    for(let i=0;i<=U;i++){
      for(let j=0;j<=V;j++){
        const r=evaluate(h,i/stepsU,j/stepsV),a=i*(V+1)+j;
        points.set(r,a*8);
        maxRadius=Math.max(maxRadius,Math.hypot(r[0],r[1],r[2]));
        if(i<U && j<V){
          const b=a+V+1;
          indices[at++]=a; indices[at++]=b; indices[at++]=b+1;
          indices[at++]=a; indices[at++]=b+1; indices[at++]=a+1;
        }
      }
    }
    return {points,indices,maxRadius};
  }
  return {evaluate,tessellate};
})();
