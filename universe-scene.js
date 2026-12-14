/* Spiral placement adapted from cpl121/create-your-galaxy, MIT.
 * Full notices: vendor/GALAXY-LICENSE.txt and vendor/THREE-LICENSE.txt.
 * All imagery is generated here; no third-party galaxy models or textures.
 */
(() => {
  'use strict';
  const $=s=>document.querySelector(s),T=THREE;
  const mobile=innerWidth<650,motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
  let reduced=motionPreference.matches;
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});}
  catch(e){$('#loading').hidden=true;$('#error').hidden=false;return;}
  const host=$('#universe');host.appendChild(renderer.domElement);
  renderer.setClearColor(0x000000,1);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,innerWidth/innerHeight,.025,440);
  const galaxy=new T.Group();galaxy.name='shared-nebula';galaxy.rotation.z=.15;scene.add(galaxy);
  const worldScale=1.25;galaxy.scale.setScalar(worldScale);
  const navigationRadius = 47 * worldScale;
  const atmosphere=new T.Group();atmosphere.name='ambient-clouds';galaxy.add(atmosphere);
  const U={uTime:{value:0},uOrbit:{value:0},uPixel:{value:1},uBrightness:{value:.9},uMist:{value:.9},uWarmth:{value:.55},uEmphasis:{value:1},uViewDistance:{value:25}};
  let seed=192837;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const normal=()=>Math.sqrt(-2*Math.log(Math.max(rand(),.000001)))*Math.cos(6.283185*rand());
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const sceneSettings=window.PORTFOLIO_DATA?.scene||{depth:1.7,rotationMinutes:25,autoRotate:true};
  const thickness=sceneSettings.depth;
  const heightScale = Math.sqrt(thickness / 2.6);
  const bodyAxes = new T.Vector3(19, 13, 10);
  const bodyCos = Math.cos(.10), bodySin = Math.sin(.10);
  U.uCloudEye = {value: new T.Vector3()};
  U.uInvHeight = {value: 1 / heightScale};
  U.uShear = {value: 0};
  const mix=(a,b,t)=>a+(b-a)*t;
  // One shared Gaussian sprite for all fine dust. Bake once; keep bright stars analytic.
  const spriteSize=128,spritePixels=new Uint8Array(spriteSize*spriteSize*4);
  for(let y=0;y<spriteSize;y++)for(let x=0;x<spriteSize;x++){
    const dx=(x+.5)/spriteSize-.5,dy=(y+.5)/spriteSize-.5,k=(y*spriteSize+x)*4;
    spritePixels[k]=spritePixels[k+1]=spritePixels[k+2]=255;
    const radialSq=dx*dx+dy*dy;
    spritePixels[k+3]=Math.round(255*Math.exp(-18*radialSq)*clamp((.25-radialSq)*26,0,1));
  }
  const dustSprite=new T.DataTexture(spritePixels,spriteSize,spriteSize,T.RGBAFormat);
  dustSprite.minFilter=dustSprite.magFilter=T.LinearFilter;dustSprite.generateMipmaps=false;dustSprite.needsUpdate=true;
  U.uDustMap={value:dustSprite};
  U.uPointLimit={value:renderer.getContext().getParameter(renderer.getContext().ALIASED_POINT_SIZE_RANGE)[1]};
  const vertex=`attribute vec3 tint;attribute float size;attribute float opacity;attribute float phase;
    uniform float uPixel;uniform float uPointLimit;uniform float uTime;uniform float uOrbit;uniform float uEmphasis;varying vec3 vTint;varying float vOpacity;varying float vCore;varying float vDustScale;varying float vNear;
    #if defined(HEART) || defined(BEACON)
    uniform float uBreathStrength;
    varying float vBreath;
    #endif
    #ifdef ORBITAL
    uniform vec3 uCloudEye;uniform float uInvHeight,uShear;
    vec3 dustSpace(vec3 p) {return vec3(p.x, p.y*uInvHeight-.11*p.x, p.z+.20*p.x);}
    // Integrate a soft layer of dust from the eye to the star where the wings overlap.
    float dustColumn(vec3 eye, vec3 star, vec3 centre, vec3 invSize) {
      vec3 origin=(eye-centre)*invSize, segment=(star-eye)*invSize;
      float len=max(.0001,length(segment));vec3 dir=segment/len;
      float along=-dot(origin,dir);vec3 offset=origin+dir*along;
      float fraction=smoothstep(-1.35,1.35,len-along)-smoothstep(-1.35,1.35,-along);
      return exp(-dot(offset,offset)*1.5)*fraction;
    }
    #endif
    void main(){vec3 point=position;
      #ifdef ORBITAL
        // Bounded differential motion within the slowly turning cloud.
        vec2 radial=point.xz-vec2(.4,-.1);float r=length(radial);
        float angle=uShear/sqrt(r*r+16.);
        float cs=cos(angle),sn=sin(angle);
        point.xz=vec2(cs*radial.x+sn*radial.y,-sn*radial.x+cs*radial.y)+vec2(.4,-.1);
      #endif
      vec4 mv=modelViewMatrix*vec4(point,1.);vTint=tint;
      #if defined(HEART) || defined(BEACON)
        float nearFade=smoothstep(.04,.27,-mv.z);
      #else
        float nearFade=smoothstep(.12,.75,-mv.z);
      #endif
      vOpacity=opacity*uEmphasis*nearFade;
      #ifdef ORBITAL
        vec3 eye=dustSpace(uCloudEye), samplePoint=dustSpace(point);
        vec3 pocket=vec3(samplePoint.x<0.?-3.4:3.4,-.72,2.6);
        float column=dustColumn(eye,samplePoint,pocket,vec3(.21,.72,.37));
        vOpacity*=exp(-.93*column);
      #endif
      gl_Position=projectionMatrix*mv;
      float depth=max(.12,-mv.z);vNear=1.-smoothstep(3.,15.,depth);
      #if defined(HEART) || defined(BEACON)
        #ifdef HEART
          float rate=1.18;
          float diameter=clamp(size*pow(23./depth,.18),84.,114.);
        #else
          float rate=1.42+.13*sin(phase);
          float diameter=clamp(82.*pow(23./depth,.23),64.,118.);
        #endif
        vBreath=uBreathStrength*(.5-.5*cos(uTime*rate+phase));
        gl_PointSize=diameter*(1.+.16*vBreath)*uPixel;
      #elif defined(VAPOUR)
        gl_PointSize=clamp(size*720./depth,3.,128.)*uPixel;
        vOpacity*=smoothstep(3.,16.,depth);
      #elif defined(DUST)
        vCore=clamp(size*pow(23./depth,.35),.20,.90);
        // Preserve the distant fine field, resolve nearby points into analytic stars.
        float distantDiameter=max(2.,vCore*6.);
        float nearDiameter=clamp(size*60./pow(depth,.78),2.,28.);
        gl_PointSize=mix(distantDiameter,nearDiameter,vNear)*uPixel;
        float variance=vCore*vCore+.07/(uPixel*uPixel);
        vDustScale=(gl_PointSize/uPixel)/(6.*sqrt(variance));
        vOpacity*=vCore*vCore/variance;
        vOpacity*=mix(.85,1.,smoothstep(2.,20.,depth))*pow(min(1.,28./depth),.78);
      #elif defined(LUMINOUS)
        float farSize=clamp(size*pow(28./depth,.55),3.,54.);
        float nearSize=clamp(size*pow(23./depth,.72),4.,96.);
        gl_PointSize=mix(farSize,nearSize,vNear)*uPixel;
      #else
        gl_PointSize=clamp(size*23./depth,.7,112.)*uPixel;
      #endif
      gl_PointSize=min(gl_PointSize,uPointLimit);}`;
  // Small overlapping parcels of gas reveal the continuous volume between stars;
  // fade them locally when flying through, so foreground stars stay sharp.
  const vapourFrag=`precision highp float;uniform float uBrightness,uMist;varying vec3 vTint;varying float vOpacity;
    void main(){vec2 q=2.*gl_PointCoord-1.;float d=dot(q,q);
      gl_FragColor=vec4(vTint,uBrightness*uMist*vOpacity*exp(-3.6*d)*(1.-smoothstep(.50,1.,d)));}`;
  const starFrag=`precision highp float;uniform float uBrightness;uniform float uWarmth;uniform sampler2D uDustMap;
    varying vec3 vTint;varying float vOpacity;varying float vDustScale;varying float vNear;
    void main(){vec2 uv=(gl_PointCoord-.5)*vDustScale+.5;
      float distant=texture2D(uDustMap,uv).a;
      float d=length(gl_PointCoord-.5)*2.;
      float aa=max(fwidth(d),.012);
      float nucleus=1.-smoothstep(.23-aa,.23+aa,d);
      float halo=exp(-d*d*9.)*(1.-smoothstep(.65,1.,d));
      float core=mix(distant,(nucleus+halo*.10)*1.8,vNear);
      vec3 c=vTint;c.r*=.82+uWarmth*.34;
      gl_FragColor=vec4(mix(c,vec3(1.,.96,.92),mix(.055,.19,vNear)),core*vOpacity*uBrightness);}`;
  const heartFrag=`precision highp float;
    uniform float uBrightness;
    varying vec3 vTint;
    varying float vOpacity, vBreath;
    void main(){
      vec2 p=(gl_PointCoord-.5)*100.;
      float r2=dot(p,p);
      // Thin diffraction spikes fade along each axis, leaving the nucleus almost round.
      vec2 axis=abs(mat2(.993,-.122,.122,.993)*p);
      vec2 reach=mix(vec2(8.,11.),vec2(11.,15.),vBreath);
      vec2 width=.58+.43*exp(-axis/9.);
      vec2 across=axis.yx/width;
      vec2 spikes=exp(-axis/reach-.5*across*across);
      float taper=1.-smoothstep(30.,48.,length(p));
      float core=exp(-r2/5.);
      float inner=exp(-r2/(20.+10.*vBreath));
      float halo=exp(-r2/(108.+57.*vBreath));
      vec3 light=vec3(1.,.985,.94)*(core*6.2+(spikes.x+spikes.y)*taper*(1.05+.48*vBreath))
               +vTint*(inner*.69+halo*(.11+.09*vBreath));
      // Gently reduce background light directly behind the core in bright fog.
      float transmission=1.-vOpacity*.42*exp(-r2/148.);
      gl_FragColor=vec4(light*(vOpacity*uBrightness),transmission);
    }`;
  const glowFrag=`precision highp float;uniform float uBrightness;varying vec3 vTint;varying float vOpacity;varying float vNear;
    #ifdef BEACON
    varying float vBreath;
    #endif
    void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
      #ifdef BEACON
        vec2 p=abs(gl_PointCoord-.5)*2.;
        float haloD2=d*d*(1.-.51*vBreath);
        float haloGain=1.+1.05*vBreath;
        float nucleus=exp(-d*d*460.);
        float inner=exp(-haloD2*62.);
        float aura=exp(-haloD2*10.)*(1.-smoothstep(.68,1.,d));
        float rays=exp(-p.x*180.)*exp(-p.y*14.)+exp(-p.y*180.)*exp(-p.x*14.);
        vec3 light=mix(vTint,vec3(1.),.62)*nucleus*4.5+vTint*(haloGain*(inner*.85+aura*.25)+rays*.20);
        gl_FragColor=vec4(light,vOpacity*uBrightness);
      #else
      float aa=max(fwidth(d),.005);
      float disc=1.-smoothstep(.105-aa,.105+aa,d);
      float core=mix(exp(-d*d*480.),disc*.80,vNear);
      float shoulder=exp(-d*d*65.);
      float halo=exp(-d*d*7.)*(1.-smoothstep(.65,1.,d));
      vec3 light=mix(vTint,vec3(1.,.97,.94),mix(.55,.22,vNear))*core*4.8+vTint*(shoulder*.32+halo*mix(.018,.080,vNear));
      gl_FragColor=vec4(light,vOpacity*uBrightness);
      #endif
    }`;
  function makePoints(pos,col,size,alpha,phase,frag,parent=galaxy,twinkle=false,orbital=false){
    const g=new T.BufferGeometry();
    for(const [k,v,n] of [['position',pos,3],['tint',col,3],['size',size,1],['opacity',alpha,1],['phase',phase,1]]){
      g.setAttribute(k,new T.BufferAttribute(v instanceof Float32Array ? v : new Float32Array(v),n));
    }
    let vs=twinkle?vertex.replace('vOpacity=opacity*','vOpacity=opacity*(.91+.09*sin(uTime*.5+phase))*'):vertex;
    const defines=frag===starFrag?{DUST:1}:frag===glowFrag?{LUMINOUS:1}:frag===vapourFrag?{VAPOUR:1}:{};
    if(orbital)defines.ORBITAL=1;
    const mat=new T.ShaderMaterial({defines,uniforms:{...U,uEmphasis:{value:1}},vertexShader:vs,fragmentShader:frag,extensions:{derivatives:true},transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending});
    const points=new T.Points(g,mat);points.frustumCulled=false;parent.add(points);return points;
  }
  function smooth01(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function massIndex(cumulative, mass) {
    let lo = 0, hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (mass < cumulative[mid]) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  const brightAnchors=[];
  (function populateStarButterfly(){
    // Wing contours and veins are authored in a fixed plane. These small sampling
    // tables are discarded after seeding the stars; they are never drawn on screen.
    const foreOutline='M .32 .09 C .72 2.75 5.92 9.32 14.84 12.30 C 16.02 12.72 16.91 13.23 17.33 13.24 C 17.60 11.95 16.94 8.94 16.03 7.17 C 15.81 6.78 16.05 6.54 15.69 5.98 C 15.04 5.04 15.34 5.02 14.77 4.35 C 14.04 3.51 14.14 3.32 13.46 2.87 C 10.41 .85 6.18 .13 2.52 -.04 C 1.45 -.09 .72 -.22 .32 .09 Z';
    const hindOutline='M .40 -.43 C 2.43 -.68 6.94 -1.04 11.58 .32 C 12.24 .49 12.81 .81 12.93 .29 C 13.31 -1.18 12.73 -2.84 11.68 -3.73 C 11.14 -4.06 11.54 -4.50 10.94 -4.92 C 10.44 -5.35 10.08 -5.35 9.83 -5.83 C 9.03 -7.37 8.61 -9.90 7.62 -11.62 C 7.45 -11.91 7.16 -11.89 7.21 -11.38 C 7.30 -9.84 7.16 -7.94 6.73 -7.74 C 6.06 -7.87 5.71 -8.18 5.22 -7.79 C 4.34 -7.98 3.48 -7.34 3.12 -6.52 C 1.80 -5.40 .90 -2.46 .40 -.43 Z';
    const foreVeins=[
      'M .34 .25 C 2.34 2.27 6.49 5.55 8.98 6.49 C 11.28 7.65 14.06 10.42 16.92 12.90',
      'M 4.72 3.86 C 6.34 4.45 8.00 4.70 10.33 4.67 C 11.44 4.72 13.47 5.72 15.73 6.51',
      'M 8.92 6.48 C 10.59 6.13 12.96 7.53 16.33 8.55',
      'M 1.08 .45 C 4.81 1.90 7.76 2.31 10.57 2.19 C 11.72 2.10 12.72 2.54 13.68 2.96'];
    const hindVeins=[
      'M .55 -.37 C 4.29 -1.85 8.21 -1.33 12.42 -.73',
      'M .63 -.61 C 3.81 -2.45 7.78 -3.50 11.68 -3.69',
      'M 1.38 -1.28 C 3.34 -3.09 6.53 -4.47 8.22 -5.90 C 8.64 -6.78 7.83 -9.73 7.60 -11.47',
      'M 2.24 -2.16 C 3.04 -4.15 5.06 -6.92 6.70 -7.72'];
    const samplingScale=14, samplingWidth=260, samplingHeight=389, topY=14.65;
    function buildWing(outline, veins, fore) {
      const c=document.createElement('canvas');c.width=samplingWidth;c.height=samplingHeight;
      const ctx=c.getContext('2d',{willReadFrequently:true}), contour=new Path2D(outline);
      ctx.setTransform(samplingScale,0,0,-samplingScale,2,topY*samplingScale);
      ctx.fillStyle='#f00';ctx.fill(contour);ctx.clip(contour);ctx.globalCompositeOperation='lighter';
      ctx.lineCap='round';ctx.lineJoin='round';
      const stroke=(path,colour,width)=>{ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke(path);};
      stroke(contour,'rgb(0,60,0)',1.32);stroke(contour,'rgb(0,135,0)',.36);
      for(const d of veins) {const p=new Path2D(d);stroke(p,'rgb(0,0,65)',1.15);stroke(p,'rgb(0,0,138)',.34);}
      const pixels=ctx.getImageData(0,0,c.width,c.height).data, mass=new Float64Array(c.width*c.height);
      const signals=new Uint8Array(mass.length*4);
      // Broken pearly windows near the tips add a scale between a vein and a star.
      const windows=fore?[[15.68,8.88,.34,1.10],[14.77,6.60,.30,.82],[13.53,5.01,.28,.64],[12.22,3.78,.21,.49]]:
                         [[10.67,-3.44,.47,.63],[9.42,-4.86,.39,.54],[7.78,-6.45,.34,.59]];
      let total=0;
      for(let i=0;i<mass.length;i++) {
        const coverage=pixels[4*i+3]/255;
        if(coverage>0) {
          const x=(i%c.width+.5-2)/samplingScale, y=topY-(Math.floor(i/c.width)+.5)/samplingScale;
          const edge=pixels[4*i+1]/230, vein=pixels[4*i+2]/220;
          const v=fieldNoise(x*.28+2.9,y*.34+6.5,fore?1.7:4.9);
          const fine=fieldNoise(x*.73+1.9*v,y*.77+.95*v,fore?2.8:6.7);
          const filament=1-smooth01(Math.abs(fine-.48)/.22);
          const radial=Math.hypot(x, .85*y);
          // Torn, intermittent light along the edges; a few quiet pools in the membrane.
          const pool=fore?Math.exp(-(((x-12)/2.0)**2+((y-5.4)/2.7)**2)):Math.exp(-(((x-8.95)/1.43)**2+((y+3.96)/1.41)**2));
          const patina=(.18+.85*v*v+.48*filament*filament)*(1-.81*pool);
          let fleck=0;
          for(const [cx,cy,wx,wy] of windows){
            const dy=y-cy,dx=(x-cx)-dy*(fore?.43:.62);
            if(Math.abs(dx)>2.5*wx||Math.abs(dy)>2.5*wy)continue;
            fleck=Math.max(fleck,Math.exp(-(dx*dx/(wx*wx)+dy*dy/(wy*wy))));
          }
          total+=coverage*((.37+1.32*patina)*(.60+.47*radial/16)+edge*(.48+1.52*v)+vein*(1.24+4.1*v)+3.95*fleck);
          signals[i*4]=Math.min(255,Math.round(edge*255));signals[i*4+1]=Math.min(255,Math.round(vein*255));
          signals[i*4+2]=Math.min(255,Math.round(patina*170));signals[i*4+3]=Math.round(fleck*255);
        }
        mass[i]=total;
      }
      return {mass,total,signals};
    }
    const lattice=Float32Array.from({length:32*32*32},rand);
    function fieldNoise(x,y,z) {
      const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
      const tx=smooth01(x-ix),ty=smooth01(y-iy),tz=smooth01(z-iz);
      const a=ix&31,b=(ix+1)&31,j=(iy&31)*32,k=((iy+1)&31)*32,f=(iz&31)*1024,g=((iz+1)&31)*1024;
      return mix(mix(mix(lattice[f+j+a],lattice[f+j+b],tx),mix(lattice[f+k+a],lattice[f+k+b],tx),ty),
                 mix(mix(lattice[g+j+a],lattice[g+j+b],tx),mix(lattice[g+k+a],lattice[g+k+b],tx),ty),tz);
    }
    const foreWing=buildWing(foreOutline,foreVeins,true),hindWing=buildWing(hindOutline,hindVeins,false);
    const poseCos=Math.cos(.32),poseSin=Math.sin(.32);
    const pose=(p,x,y,d)=>p.set(x,poseCos*y+poseSin*d,-poseSin*y+poseCos*d);
    const rootLight=[1,.59,.25],pearl=[.98,.78,.78],violet=[.46,.24,.84],glacier=[.15,.58,.98],ember=[.91,.28,.48];
    const accents=[[.96,.74,.62],[.74,.76,1],[.55,.76,1],[1,.62,.75]];
    function makeGalaxyStars(count,luminous,diffuseHalo=false,vapour=false) {
      const positions=new Float32Array(count*3),tints=new Float32Array(count*3);
      const sizes=new Float32Array(count),opacity=new Float32Array(count),phases=new Float32Array(count);
      const p=new T.Vector3();
      for(let i=0;i<count;i++) {
        const family=rand(),sign=rand()<.5?-1:1;
        let toneA=rootLight,toneB=pearl,toneMix=0,shine=0,strength=1;
        if(family<(diffuseHalo?.56:luminous?.078:.026)) {
          // A sparse, independent stellar volume continues beyond and between the wings.
          p.set(normal()*13.0,normal()*6.5,normal()*10.8);toneA=violet;toneB=glacier;toneMix=.20+.62*rand();
          strength=diffuseHalo?.37:vapour?.10:.43;
        } else if(!diffuseHalo && family<(vapour?.135:luminous?.142:.106)) {
          const k=rand();let x,y,d;
          if(k<.38){x=normal()*.62;y=normal()*1.19+.22;d=normal()*1.23;}
          else if(k<.433){x=normal()*.30;y=1.85+normal()*.36;d=.44+normal()*.59;}
          else{const u=rand(),r=.11+.43*Math.pow(1-u,.53);x=normal()*r;y=-.37-4.68*u+normal()*.21;d=-.65*u+normal()*r*1.2;}
          if(vapour||rand()<.19){x+=normal()*1.04;y+=normal()*.76;d+=normal()*1.62;}
          pose(p,x,y,d);toneMix=rand()*.32;strength=1.10;
        } else if(!diffuseHalo && !vapour && family<(luminous?.146:.111)) {
          const t=rand(),e=rand()<.10;const fuzz=e?.13:.054+.044*t;
          const u=e?.982+.018*rand():t;
          pose(p,sign*(.19+2.73*u*u+.17*Math.sin(4*u))+normal()*fuzz,1.76+5.43*u+normal()*fuzz,.39+.48*Math.sin(3*u)+normal()*.16);
          toneA=pearl;toneB=rootLight;toneMix=.36;strength=.77;
        } else {
          const fore=rand()<.625, wing=fore?foreWing:hindWing;
          const cell=massIndex(wing.mass,rand()*wing.total);
          const x=(cell%samplingWidth+rand()-2)/samplingScale,y=topY-(Math.floor(cell/samplingWidth)+rand())/samplingScale;
          const edge=wing.signals[cell*4]/255,vein=wing.signals[cell*4+1]/255,patina=wing.signals[cell*4+2]/255,fleck=wing.signals[cell*4+3]/255;
          const u=clamp(x/(fore?17.4:13.1),0,1),swell=Math.sin(u*Math.PI);
          // The forewings rise towards the visitor, the hindwings sweep behind.
          // Each has a full star volume plus denser folds at different depths.
          const ripple=Math.sin(x*.49-y*.35+sign*.48)+.50*Math.sin(x*.85+y*.61+sign*1.3);
          const ridge=fore?x*(sign===1?.29:.46)+swell*(.72+1.08*ripple):-x*(sign===1?.32:.21)-1.02+swell*.88*ripple;
          const spread=diffuseHalo?1.42:vapour?.87:.28;
          const seam=Math.max(vein,fleck,.62*edge);
          const soft=(spread+.14*(1-edge))*(.64+.48*patina)*(1-.61*seam);
          const depth=ridge+normal()*(diffuseHalo?2.74:(.52+1.31*swell)*(1-.72*seam))+.45*ripple;
          const xx=sign*(x+normal()*soft+.22*swell*ripple);
          const yy=y+(sign===1?.012:.081)*x+.32*swell*ripple+normal()*soft;
          pose(p,xx,yy,depth);
          if(fore){toneA=violet;toneB=glacier;toneMix=smooth01(.11+.77*u+.19*patina+.07*sign);}
          else{toneA=ember;toneB=violet;toneMix=smooth01(.17+.61*u+.13*patina+.06*sign);}
          // Pearly scales follow veins and interrupted folds; no unbroken drawn border.
          shine=clamp((.65*vein+.24*edge)*(.48+patina)+.84*fleck+.48*(1-smooth01(x/6.7)),0,.93);
          strength=(diffuseHalo?.43:1)*(.41+patina*.93+.49*vein+.24*edge+.67*fleck);
        }
        const off=i*3;
        positions[off]=.4+p.x;positions[off+1]=.2+p.y*heightScale;positions[off+2]=-.1+p.z;
        const accent=accents[Math.floor(rand()*accents.length)],accentMix=(luminous?.76:.40)*Math.pow(rand(),3);
        for(let ch=0;ch<3;ch++)tints[off+ch]=mix(mix(mix(toneA[ch],toneB[ch],toneMix),pearl[ch],shine),accent[ch],accentMix);
        const power=Math.pow(rand(),luminous?4.8:3);
        sizes[i]=vapour?.84+2.10*rand():luminous?4.6+24*power+19*Math.pow(power,13):.24+.40*power;
        opacity[i]=strength*(vapour?.016+.023*rand():luminous?.16+1.48*power:.14+.81*power);
        if(luminous&&sizes[i]>19)brightAnchors.push({x:p.x,y:positions[off+1],z:p.z,shear:1/Math.sqrt(p.x*p.x+p.z*p.z+16)});
      }
      const stars=makePoints(positions,tints,sizes,opacity,phases,vapour?vapourFrag:luminous?glowFrag:starFrag,
                             diffuseHalo?atmosphere:galaxy,false,true);
      stars.name=vapour?'nebula-gas':diffuseHalo?'stellar-halo':luminous?'unified-bright':'unified-dust';
    }
    makeGalaxyStars(mobile?107000:267000,false);
    makeGalaxyStars(mobile?17100:42800,false,true);
    makeGalaxyStars(mobile?4700:12800,true);
    makeGalaxyStars(mobile?1900:4200,false,false,true);
  })();

  // The full-resolution star image supplies all of the light for the surrounding haze.
  // Average progressively larger areas before diffusion so subpixel stars contribute
  // stably while the camera moves. Only the first and last passes are full resolution.
  const hdr = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  const opts = {type: hdr ? T.HalfFloatType : T.UnsignedByteType, minFilter: T.LinearFilter,
                magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false};
  const light = new T.WebGLRenderTarget(1, 1, opts);
  const bloomLevels = Array.from({length: 3}, () => new T.WebGLRenderTarget(1, 1, opts));
  const diffuseLight = new T.WebGLRenderTarget(1, 1, opts);
  const postScene = new T.Scene(), postCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postVertex = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const downsample = new T.ShaderMaterial({
    uniforms: {source: {value: null}, stepUV: {value: new T.Vector2()}, gain: {value: 1}},
    vertexShader: postVertex,
    fragmentShader: `varying vec2 vUv; uniform sampler2D source; uniform vec2 stepUV; uniform float gain;
      void main() {
        vec2 d = stepUV;
        vec3 sum = texture2D(source, vUv + d).rgb + texture2D(source, vUv - d).rgb
                 + texture2D(source, vUv + vec2(d.x,-d.y)).rgb + texture2D(source, vUv + vec2(-d.x,d.y)).rgb;
        gl_FragColor = vec4(sum * (.25 * gain), 1.);
      }`,
    depthTest: false, depthWrite: false
  });
  const diffuseMaterial = new T.ShaderMaterial({
    uniforms: {small: {value: bloomLevels[0].texture}, medium: {value: bloomLevels[1].texture},
               broad: {value: bloomLevels[2].texture}, mediumStep: {value: new T.Vector2()},
               broadStep: {value: new T.Vector2()}},
    vertexShader: postVertex,
    fragmentShader: `varying vec2 vUv; uniform sampler2D small, medium, broad; uniform vec2 mediumStep, broadStep;
      vec3 spread(sampler2D map, vec2 d) {
        vec3 c = texture2D(map, vUv).rgb * .25;
        c += (texture2D(map, vUv + vec2(d.x,0)).rgb + texture2D(map, vUv - vec2(d.x,0)).rgb
            + texture2D(map, vUv + vec2(0,d.y)).rgb + texture2D(map, vUv - vec2(0,d.y)).rgb) * .125;
        c += (texture2D(map,vUv+d).rgb + texture2D(map,vUv-d).rgb
            + texture2D(map,vUv+vec2(d.x,-d.y)).rgb + texture2D(map,vUv+vec2(-d.x,d.y)).rgb) * .0625;
        return c;
      }
      void main() {
        vec3 c = texture2D(small, vUv).rgb * .14 + spread(medium, mediumStep) * .52 + spread(broad, broadStep) * .34;
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false
  });
  const finalMat = new T.ShaderMaterial({
    uniforms: {source: {value: light.texture}, halo: {value: diffuseLight.texture}, uMist: U.uMist,
               haloGain: {value: hdr ? 2.55 : 2.55 / 4}},
    vertexShader: postVertex,
    fragmentShader: `varying vec2 vUv; uniform sampler2D source, halo; uniform float uMist, haloGain;
      void main() {
        vec4 stars = texture2D(source,vUv);
        vec3 c = stars.rgb + texture2D(halo,vUv).rgb * (uMist * haloGain * min(stars.a,1.));
        c = max(vec3(0.), c);
        float peak = max(.00001, max(c.r, max(c.g, c.b)));
        vec3 hue = c * ((1. - exp(-peak)) / peak);
        c = pow(mix(hue, 1. - exp(-c), .38), vec3(.72));
        float vignette = 1. - .17 * smoothstep(.25,.8,length(vUv-.5));
        gl_FragColor = vec4(c * vignette, 1.);
      }`,
    depthTest: false, depthWrite: false
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), finalMat);
  quad.frustumCulled = false;
  postScene.add(quad);
  // Scattered nearby stars cross the line of sight ahead of the slower distant field.
  const p=[],c=[],s=[],a=[],ph=[];
  for(let i=0;i<1600;i++){
    p.push((rand()-.5)*95,(rand()-.5)*60,(rand()-.5)*90);
    const bright = rand() < .085;
    c.push(...[[.55,.69,.91],[.75,.60,.85],[.95,.79,.62]][i%3]);
    s.push(bright ? 17+rand()*26 : 3+rand()*6);
    a.push(bright ? .85+rand()*.55 : .29+rand()*.58);ph.push(rand()*6.28);
  }
  makePoints(p,c,s,a,ph,glowFrag,scene,true);
  const savedSeed=seed;seed=741892;
  {const p=[],c=[],s=[],a=[],ph=[];
    for(let i=0;i<(mobile?9500:22000);i++){
      const r=35+rand()*65,az=rand()*Math.PI*2,h=rand()*2-1,q=Math.sqrt(1-h*h);
      p.push(Math.cos(az)*q*r,h*r*.65,Math.sin(az)*q*r);
      c.push(.64,.75,.97);s.push(.29+Math.pow(rand(),4)*.52);a.push(.20+Math.pow(rand(),3)*.85);ph.push(0);
    }
    const distant=makePoints(p,c,s,a,ph,starFrag,scene);distant.name='distant-starfield';
  }
  seed=savedSeed;
  // Each wing carries one category. Keep every authored project offset relative
  // to its original category, so flying, picking and editing agree on its location.
  const wingSites={products:[-7.35,-4.77,-.79],stories:[9.8,4.57,2.89],experiments:[7.8,-5.07,-1.49],hobbies:[-8.8,6.08,3.2]};
  const regions=window.GALAXY_CONTENT.regions.map(r=>{
    const origin=new T.Vector3(...r.position),site=wingSites[r.slug];
    const position=site?new T.Vector3(site[0],site[1]*heightScale,site[2]):origin.clone();
    return {...r,position,offset:position.clone().sub(origin)};
  });
  const stars=(window.GALAXY_CONTENT?.stars||[
    {name:'微光',position:new T.Vector3(-3.2,.25,2.2),color:[.65,.62,1]},
    {name:'回声',position:new T.Vector3(4.4,.3,.8),color:[.44,.72,1]},
    {name:'远方',position:new T.Vector3(1.8,.2,-4.2),color:[1,.54,.74]},
    {name:'初见',position:new T.Vector3(-5.4,.12,-1.5),color:[1,.79,.50]}
  ]).map(star=>{
    const position=Array.isArray(star.position)?new T.Vector3(...star.position):star.position.clone();
    if(regions[star.region])position.add(regions[star.region].offset);
    return {...star,position};
  });
  const phaseStep=Math.PI*(3-Math.sqrt(5));
  const navigationBreath={value:0},heartBreath={value:0};
  const projectLights=makePoints(stars.flatMap(s=>s.position.toArray()),stars.flatMap(s=>s.color),stars.map(()=>23),stars.map(()=>.9),stars.map((_,i)=>(i+.5)*phaseStep),glowFrag);
  projectLights.material.defines.BEACON=1;
  projectLights.material.uniforms.uBreathStrength=navigationBreath;
  const heartPosition=new T.Vector3(.4,.3,-.1);
  const heartLight=makePoints(heartPosition.toArray(),[1,.82,.59],[100],[1],[0],heartFrag);
  heartLight.name='about-me-primary-star';heartLight.material.defines.HEART=1;
  heartLight.material.uniforms.uBreathStrength=heartBreath;
  // Draw this sprite over the accumulated stars. Preserve its transmission for the fog pass.
  heartLight.renderOrder=1;
  heartLight.material.blending=T.CustomBlending;
  heartLight.material.blendSrc=T.OneFactor;
  heartLight.material.blendDst=T.SrcAlphaFactor;
  heartLight.material.blendSrcAlpha=T.OneFactor;
  heartLight.material.blendDstAlpha=T.ZeroFactor;
  let heartOpen=false,beforeHeart=null;
  let hovered=-1,selected=-1,spin=0,paused=reduced,elapsed=0,last=performance.now(),frames=0,flight=null,visible=true;
  const rotationSpeed=Math.PI*2/(sceneSettings.rotationMinutes*60);
  let motionHoldUntil=0,rotationMoving=false;
  function holdMotion(){motionHoldUntil=performance.now()+6000;}
  // Stop immediately when aiming; the same transform drives particles and hit targets.
  document.addEventListener('pointerdown',holdMotion,true);
  document.addEventListener('wheel',holdMotion,{capture:true,passive:true});
  document.addEventListener('keydown',holdMotion,true);
  // Leave the legend a quiet left margin on a monitor, and space above and below on a phone.
  const stacked=matchMedia('(orientation:portrait), (max-width:700px) and (min-height:556px)');
  const home=()=>{
    const aspect=innerWidth/innerHeight;
    const distance=stacked.matches ? Math.max(94,5+65.35/aspect) : Math.max(64,6+98/aspect);
    const center=stacked.matches ? -1.02 : -Math.min(14.3,.128*distance*aspect);
    return {yaw:0,pitch:.34,distance,pivot:new T.Vector3(center,2.0,1.2)};
  };
  const overview=()=>{const wide=home();wide.distance*=1.5;return wide;};
  const clone=v=>({...v,pivot:v.pivot.clone()});
  let view=home(),target=clone(view),beforeFocus=null;
  const beaconColors=[[.12,.72,1.],[1.,.16,.65],[.35,1.,.64],[.52,.35,1.]];
  const beaconPositions=regions.flatMap(r=>[r.position.x,r.position.y+.5,r.position.z-r.radius*.25]);
  const regionBeacons=makePoints(beaconPositions,regions.flatMap((r,i)=>beaconColors[i%beaconColors.length]),regions.map(()=>82),regions.map(()=>.9),regions.map((_,i)=>(i+1)*phaseStep),glowFrag);
  regionBeacons.name='category-colored-stars';regionBeacons.material.defines.BEACON=1;
  regionBeacons.material.uniforms.uBreathStrength=navigationBreath;
  let activeRegion=-1,beforeRegion=null,zoomOrigin=null;
  const velocity={x:0,y:0},cursor={x:0,y:0},parallax={x:0,y:0},pointers=new Map();let drag=null,pinch=0,wheelFocus=null;
  const projected=new T.Vector3(),world=new T.Vector3(),raycaster=new T.Raycaster();
  const markerLayer=$('#star-targets'),tooltip=$('#star-tooltip');
  stars.forEach((star,i)=>{
    const b=document.createElement('button');b.className='star-target';b.setAttribute('aria-label',`${star.category==='hobbies'?'看看爱好':'查看项目'}：${star.name}`);b.innerHTML='<span></span>';
    const label=document.createElement('em'),name=document.createElement('strong'),kind=document.createElement('small'),preview=document.createElement('small');
    name.textContent=star.name;kind.textContent=star.kind;preview.className='star-preview';preview.textContent=star.summary;
    const action=document.createElement('b');action.textContent=star.category==='hobbies'?'看看这份喜欢 ↗':'查看项目 ↗';preview.appendChild(action);label.append(name,kind,preview);b.appendChild(label);markerLayer.appendChild(b);star.button=b;
    b.onpointerenter=()=>showHover(i);b.onpointerleave=()=>showHover(-1);b.onfocus=()=>showHover(i);b.onblur=()=>showHover(-1);b.onclick=()=>focusStar(i);
    b.onwheel=onWheel;
  });
  function showHover(i){hovered=i;stars.forEach((s,j)=>s.button.toggleAttribute('data-star-active',j===i));tooltip.hidden=true;const alpha=projectLights.geometry.attributes.opacity;stars.forEach((s,j)=>alpha.setX(j,j===i?1.55:.9));alpha.needsUpdate=true;}
  regions.forEach((r,i)=>{const b=document.createElement('button');b.className='region-target';const number=document.createElement('small'),title=document.createElement('strong'),detail=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');title.textContent=r.name;const count=stars.filter(s=>s.region===i).length;detail.textContent=count?count+(r.slug==='hobbies'?' 种喜欢 · 靠近看看':' 件作品 · 靠近探索'):'创作区域 · 待加入作品';b.append(number,title,detail);b.setAttribute('aria-label','进入'+r.name+'星系');b.onclick=()=>enterRegion(i);b.addEventListener('wheel',onWheel,{passive:false});$('#region-targets').appendChild(b);r.button=b;});
  function regionView(i){galaxy.updateMatrixWorld(true);const center=galaxy.localToWorld(regions[i].position.clone());
    // Offset the camera target to leave a quiet introduction column beside the content.
    if(i===0){center.x+=(innerWidth<650?.5:-1.05)*worldScale;center.z+=(innerWidth<650?-1.0:0)*worldScale;}
    return {yaw:0,pitch:.58,distance:(innerWidth<650?16:10.8)*worldScale,pivot:center};}
  function enterRegion(i){if(i<0||i>=regions.length)return;if(activeRegion<0)beforeRegion=clone(heartOpen&&beforeHeart?beforeHeart:view);if(selected>=0)leaveStar(false);
    if(heartOpen)closeHeart(false);
    activeRegion=i;showHover(-1);fly(regionView(i),1800);window.dispatchEvent(new CustomEvent('universe:region',{detail:{index:i}}));
  }
  function exitRegion(){const old=activeRegion;if(heartOpen)closeHeart(false);if(selected>=0)leaveStar(false);activeRegion=-1;showHover(-1);fly(beforeRegion||home(),1800);beforeRegion=null;zoomOrigin=null;
    window.dispatchEvent(new CustomEvent('universe:region',{detail:{index:-1}}));if(old>=0)requestAnimationFrame(()=>regions[old].button.focus({preventScroll:true}));}
  window.addEventListener('universe:enter',e=>enterRegion(e.detail.index));
  window.addEventListener('universe:exit',exitRegion);
  window.addEventListener('universe:recenter',()=>{if(activeRegion>=0)fly(regionView(activeRegion));});
  function openHeart(){if(heartOpen)return;if(selected>=0)leaveStar();beforeHeart=clone(view);heartOpen=true;showHover(-1);$('#settings').hidden=true;$('#about-universe').hidden=false;document.body.classList.add('reading-intro');
    const center=galaxy.localToWorld(heartPosition.clone());if(innerWidth>=650)center.x+=1.5;fly({yaw:0,pitch:.58,distance:innerWidth<650?16:13,pivot:center},1500);$('#close-about').focus({preventScroll:true});window.dispatchEvent(new Event('universe:heart-open'));}
  function closeHeart(restore=true){if(!heartOpen)return;heartOpen=false;$('#about-universe').hidden=true;document.body.classList.remove('reading-intro');if(restore&&beforeHeart){fly(beforeHeart);$('#universe-heart').focus({preventScroll:true});}beforeHeart=null;window.dispatchEvent(new CustomEvent('universe:heart-close',{detail:{restore}}));}
  $('#universe-heart').onclick=openHeart;$('#universe-heart').addEventListener('wheel',onWheel,{passive:false});$('#close-about').onclick=()=>closeHeart();window.addEventListener('universe:heart',openHeart);
  function setJourney(name){document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===name);b.setAttribute('aria-pressed',String(b.dataset.view===name));});}
  function fly(to,duration=1700){wheelFocus=null;velocity.x=velocity.y=0;target=clone(to);document.body.classList.toggle('travelling',!reduced);if(reduced){view=clone(to);flight=null;}else flight={from:clone(view),to:clone(to),started:performance.now(),duration};}
  function cancelFlight(){if(flight){target=clone(view);flight=null;}document.body.classList.remove('travelling');velocity.x=velocity.y=0;}
  function focusStar(i){
    if(!stars[i])return;
    const region=stars[i].region??0;
    if(activeRegion!==region){if(activeRegion<0)beforeRegion=zoomOrigin||clone(view);activeRegion=region;window.dispatchEvent(new CustomEvent('universe:region',{detail:{index:region,passive:true}}));}
    if(selected<0)beforeFocus=clone(flight?.to||view);selected=i;showHover(-1);document.body.classList.add('focused');$('#settings').hidden=true;$('#appearance').setAttribute('aria-expanded','false');
    galaxy.updateMatrixWorld(true);const center=galaxy.localToWorld(stars[i].position.clone());
    $('#card-title').textContent=stars[i].name;$('#star-card').hidden=false;
    window.dispatchEvent(new CustomEvent('galaxy:focus',{detail:{index:i}}));
    // Keep the selected point on the uncovered half of the desktop scene.
    if(innerWidth>=650)center.x+=1.3;
    fly({yaw:0,pitch:.58,distance:innerWidth<650?9:7.8,pivot:center},1400);setJourney('');
    $('#leave-star').focus({preventScroll:true});
  }
  function leaveStar(restore=true){const old=selected;selected=-1;document.body.classList.remove('focused');$('#star-card').hidden=true;showHover(-1);if(restore&&beforeFocus){fly(beforeFocus);if(old>=0)$('#project-list-toggle').focus({preventScroll:true});}beforeFocus=null;window.dispatchEvent(new CustomEvent('galaxy:leave',{detail:{restoring:restore}}));}
  window.addEventListener('galaxy:select',e=>{const i=e.detail?.index;if(Number.isInteger(i)&&i>=0&&i<stars.length)focusStar(i);});
  window.addEventListener('galaxy:return',()=>leaveStar());
  $('#leave-star').onclick=()=>leaveStar();
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    leaveStar(false);const mode=b.dataset.view,to=home();if(mode==='wander'){to.yaw=-.23;to.pitch=.27;to.distance=mobile?17:12.2;to.pivot.set(1.6,.1,1.4);}if(mode==='core'){to.yaw=.12;to.pitch=.45;to.distance=mobile?13:7.8;}
    fly(to,2200);setJourney(mode);
  });
  $('#reset').textContent='星云总览';$('#reset').onclick=()=>{exitRegion();fly(overview());};
  const pause=$('#pause');function updatePause(){pause.textContent=paused?'继续流动':'暂停流动';pause.setAttribute('aria-pressed',String(paused));}
  let pauseWasChosen=false;
  pause.onclick=()=>{pauseWasChosen=true;paused=!paused;updatePause();};updatePause();
  motionPreference.addEventListener('change',event=>{
    reduced=event.matches;
    if(!pauseWasChosen)paused=reduced;
    updatePause();
  });
  const immersive=$('#immersive');immersive.onclick=()=>{const on=document.body.classList.toggle('immersive');immersive.innerHTML=on?'显示文字 <kbd>H</kbd>':'只看星河 <kbd>H</kbd>';immersive.setAttribute('aria-pressed',String(on));$('#settings').hidden=true;$('#appearance').setAttribute('aria-expanded','false');showHover(-1);};
  const appearance=$('#appearance'),settings=$('#settings');appearance.onclick=()=>{settings.hidden=!settings.hidden;appearance.setAttribute('aria-expanded',String(!settings.hidden));};
  if (new URLSearchParams(location.search).get('panel') === 'music') {
    appearance.click();
    settings.querySelector('.soundtrack-choices')?.scrollIntoView({block:'nearest'});
  }
  $('#close-settings').onclick=()=>{settings.hidden=true;appearance.setAttribute('aria-expanded','false');appearance.focus();};
  for(const[id,key]of[['mist','uMist'],['brightness','uBrightness'],['warmth','uWarmth']])$('#'+id).oninput=e=>U[key].value=Number(e.target.value)/100;
  addEventListener('keydown',e=>{
    if($('#works-index').open||$('#cinema').open)return;
    if(e.key==='Escape'){if(!settings.hidden){settings.hidden=true;appearance.setAttribute('aria-expanded','false');appearance.focus();}else if(heartOpen)closeHeart();else if(selected>=0)leaveStar();else if(document.body.classList.contains('immersive'))immersive.click();else if(activeRegion>=0)exitRegion();return;}
    if(/^(INPUT|TEXTAREA|SELECT|AUDIO)$/.test(e.target.tagName))return;
    if(e.key.toLowerCase()==='h')immersive.click();
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();pause.click();}
  });
  const pickInverse = new T.Matrix4(), localRay = new T.Ray(), pickDelta = new T.Vector3();
  const panPlane = new T.Plane(), panNormal = new T.Vector3();
  function aim(x,y) {
    raycaster.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2), camera);
  }
  function panBetween(fromX, fromY, toX, toY) {
    aim(fromX, fromY);
    const from = raycaster.ray.intersectPlane(panPlane, new T.Vector3());
    aim(toX, toY);
    const to = raycaster.ray.intersectPlane(panPlane, new T.Vector3());
    if (from && to) target.pivot.add(from.sub(to)).clampLength(0, navigationRadius);
  }
  function ellipsoidSpace(v) {
    const y = v.y / heightScale;
    return v.set(bodyCos*v.x+bodySin*y, -bodySin*v.x+bodyCos*y, v.z).divide(bodyAxes);
  }
  function cloudDepth() {
    localRay.copy(raycaster.ray).applyMatrix4(pickInverse.copy(galaxy.matrixWorld).invert());
    const slope = 2 * Math.tan(camera.fov * Math.PI / 360) * 8 / innerHeight;
    let best = 1, depth = 0;
    for (const star of brightAnchors) {
      const angle = U.uShear.value * star.shear, c = Math.cos(angle), s = Math.sin(angle);
      pickDelta.set(.4+c*star.x+s*star.z, star.y, -.1-s*star.x+c*star.z).sub(localRay.origin);
      const along = pickDelta.dot(localRay.direction);
      if (along < .3) continue;
      const score = pickDelta.addScaledVector(localRay.direction,-along).lengthSq() / (along*along*slope*slope);
      if (score < best) { best = score; depth = along; }
    }
    if (!depth) {
      // In a gap between bright stars, aim inside the volume traversed by the ray.
      const origin = ellipsoidSpace(localRay.origin.clone().sub(new T.Vector3(.4,.2,-.1)));
      const dir = ellipsoidSpace(localRay.direction.clone());
      const a = dir.lengthSq(), middle = -origin.dot(dir) / a;
      const halfChordSq = (1.12 - origin.addScaledVector(dir,middle).lengthSq()) / a;
      if (halfChordSq > 0) {
        const half = Math.sqrt(halfChordSq), near = Math.max(0, middle-half), far = middle+half;
        if (far > near) depth = mix(near,far,.42);
      }
    }
    return depth ? galaxy.localToWorld(localRay.at(depth, new T.Vector3())) : null;
  }
  function zoomAnchor(x,y){
    galaxy.updateMatrixWorld(true);aim(x,y);
    // Prefer visible content markers at their authored depth when aimed at them.
    let closest=null,best=42;
    for(const star of stars){
      if(!star.screen || star.button.hidden)continue;
      const d=Math.hypot(star.screen.x-x,star.screen.y-y);
      if(d<best){closest=star.position;best=d;}
    }
    for(let i=0;i<regions.length;i++){
      const region=regions[i];if(!region.screen || region.button.hidden)continue;
      const d=Math.hypot(region.screen.x-x,region.screen.y-y);
      if(d<Math.min(best,27)){closest=new T.Vector3().fromArray(beaconPositions,i*3);best=d;}
    }
    const heart=$('#universe-heart');
    if(!heart.hidden && Math.hypot(parseFloat(heart.style.left)-x,parseFloat(heart.style.top)-y)<Math.min(best,heart.clientWidth/2))closest=heartPosition;
    if(closest){const anchor=galaxy.localToWorld(closest.clone());const normal=camera.getWorldDirection(new T.Vector3()),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,anchor),hit=new T.Vector3();if(raycaster.ray.intersectPlane(plane,hit))return hit;}
    const cloud = cloudDepth();
    if (cloud) return cloud;
    // The diffuse outskirts extend beyond the body of the nebula.
    const plane=new T.Plane(new T.Vector3(0,1,0),-.2).applyMatrix4(galaxy.matrixWorld),hit=new T.Vector3();
    if(raycaster.ray.intersectPlane(plane,hit)&&hit.lengthSq()<=navigationRadius*navigationRadius)return hit;
    return view.pivot.clone();
  }
  function discoverRegion(anchor,inward){
    if(selected>=0)return;
    if(!inward&&target.distance>=home().distance*.93){
      if(activeRegion>=0){activeRegion=-1;beforeRegion=null;showHover(-1);window.dispatchEvent(new CustomEvent('universe:region',{detail:{index:-1,passive:true}}));}
      zoomOrigin=null;return;
    }
    if(!inward||target.distance>home().distance*.82)return;
    const local=galaxy.worldToLocal(anchor.clone());let nearest=-1,best=.93;
    regions.forEach((r,i)=>{const d=r.position.distanceTo(local)/r.radius;if(d<best){best=d;nearest=i;}});
    if(nearest>=0&&nearest!==activeRegion){if(activeRegion<0)beforeRegion=zoomOrigin||clone(view);activeRegion=nearest;showHover(-1);
      window.dispatchEvent(new CustomEvent('universe:region',{detail:{index:nearest,passive:true}}));}
  }
  let easingHeldZoom = false;
  function zoomAt(x,y,factor,held=false){
    if(heartOpen)return;
    easingHeldZoom = held;
    cancelFlight();setJourney('');if(activeRegion<0&&factor<1&&!zoomOrigin)zoomOrigin=clone(view);
    const now=performance.now(), direction=Math.sign(1-factor);
    if (!wheelFocus || now-wheelFocus.time>320 || (wheelFocus.direction && wheelFocus.direction!==direction) || Math.hypot(x-wheelFocus.x,y-wheelFocus.y)>18) {
      wheelFocus={point:zoomAnchor(x,y),x,y,direction,time:now};
    }
    wheelFocus.time=now;wheelFocus.direction=direction;
    aim(x,y);
    const focusPlane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(panNormal),wheelFocus.point);
    const anchor=raycaster.ray.intersectPlane(focusPlane,new T.Vector3())||wheelFocus.point,previous=target.distance,
      gentleFactor=Math.pow(factor,mix(.45,1.,clamp(previous/7.,0,1))),
      next=clamp(previous*gentleFactor,.28,overview().distance*1.15);
    // Exact dolly ratio keeps the world point beneath the cursor in the same screen location.
    if(selected<0)target.pivot.lerp(anchor,1-next/previous);
    target.distance=next;discoverRegion(anchor,next<previous);
  }
  function onWheel(e){e.preventDefault();const delta=clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1),-160,160);zoomAt(e.clientX,e.clientY,Math.exp(delta*.0014));}
  host.addEventListener('wheel',onWheel,{passive:false});
  const handToggle = $('#hand-toggle');
  if (handToggle) {
    handToggle.dataset.sceneReady = 'true';
    const canMoveByHand = () => visible && !heartOpen && selected < 0 && !drag && !flight &&
      settings.hidden && $('#project-directory').hidden && !$('#works-index').open && !$('#cinema').open;
    window.addEventListener('universe:hand-aim', holdMotion);
    window.addEventListener('universe:hand-zoom', event => {
      const factor = event.detail?.factor;
      if (!canMoveByHand() || !Number.isFinite(factor) || factor <= 0) return;
      holdMotion();
      zoomAt(innerWidth / 2, innerHeight / 2, factor, event.detail.held === true);
    });
    window.addEventListener('universe:hand-zoom-end', () => {
      // Stop on the frame the visitor sees, including any unfinished camera easing.
      if (easingHeldZoom && !flight && !drag && !heartOpen && selected < 0) {
        target.distance = view.distance;
        target.pivot.copy(view.pivot);
        wheelFocus = null;
      }
      easingHeldZoom = false;
    });
    window.addEventListener('universe:hand-pan', event => {
      const { dx = 0, dy = 0 } = event.detail || {};
      if (!canMoveByHand() || !Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy)) return;
      holdMotion();
      wheelFocus = null;
      velocity.x = velocity.y = 0;
      panPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(panNormal), view.pivot);
      const x = innerWidth / 2, y = innerHeight / 2;
      panBetween(x, y, x + dx * innerWidth, y + dy * innerHeight);
    });
  }
  let gestureStart=null,gestureMoved=false,suppressClickUntil=0;
  const isScene=e=>e.target instanceof Element&&e.target.closest('#universe,#star-targets,#region-targets,#universe-heart');
  document.addEventListener('pointerdown',e=>{
    if(!isScene(e)||heartOpen)return;
    cancelFlight();showHover(-1);e.target.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){gestureStart={x:e.clientX,y:e.clientY};gestureMoved=false;suppressClickUntil=0;wheelFocus=null;
      const anchor=zoomAnchor(e.clientX,e.clientY);panPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(panNormal),anchor);}
    drag={x:e.clientX,y:e.clientY,t:performance.now()};setJourney('');
    if(pointers.size===2){gestureMoved=true;const p=[...pointers.values()];pinch=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);
      const x=(p[0].x+p[1].x)/2,y=(p[0].y+p[1].y)/2;
      wheelFocus={point:zoomAnchor(x,y),x,y,direction:0,time:performance.now()};}
  },true);
  document.addEventListener('pointermove',e=>{
    if(!isScene(e)&&!pointers.has(e.pointerId))return;
    cursor.x=e.clientX/innerWidth*2-1;cursor.y=e.clientY/innerHeight*2-1;
    if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const now=performance.now();if(gestureStart&&Math.hypot(e.clientX-gestureStart.x,e.clientY-gestureStart.y)>6)gestureMoved=true;
    if(pointers.size===2){const p=[...pointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);if(d>0&&pinch>0)zoomAt((p[0].x+p[1].x)/2,(p[0].y+p[1].y)/2,pinch/d);pinch=d;velocity.x=velocity.y=0;}
    else if(drag&&gestureMoved){
      if(e.shiftKey){const dx=(e.clientX-drag.x)*.0032,dy=(e.clientY-drag.y)*.0024;target.yaw-=dx;target.pitch=clamp(target.pitch+dy,.15,1.35);}
      else panBetween(drag.x,drag.y,e.clientX,e.clientY);
      velocity.x=velocity.y=0;
    }
    drag={x:e.clientX,y:e.clientY,t:now};
  },true);
  function release(e){if(!pointers.has(e.pointerId))return;if(gestureMoved)suppressClickUntil=performance.now()+350;pointers.delete(e.pointerId);velocity.x=velocity.y=0;drag=pointers.size?{...[...pointers.values()][0],t:performance.now()}:null;if(!pointers.size)gestureStart=null;}
  document.addEventListener('pointerup',release,true);document.addEventListener('pointercancel',release,true);
  document.addEventListener('click',e=>{if(isScene(e)&&performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  host.onpointerleave=()=>{cursor.x=cursor.y=0;};
  host.ondblclick=e=>{zoomAt(e.clientX,e.clientY,.66);};
  let framedHome=home(),framedWide=overview();
  function resize() {
    // Reframe only a resting overview on rotation or resize. Preserve a visitor’s zoom.
    if(!flight && !drag && !heartOpen && selected<0 && activeRegion<0){
      const old=[framedHome,framedWide].find(v=>Math.abs(target.distance-v.distance)<.05&&target.pivot.distanceTo(v.pivot)<.05);
      if(old){const layout=old===framedWide?overview():home();view.distance=target.distance=layout.distance;view.pivot.copy(layout.pivot);target.pivot.copy(layout.pivot);}
    }
    framedHome=home();framedWide=overview();
    const budget = innerWidth < 650 ? 2200000 : 4200000;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (innerWidth * innerHeight)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    U.uPixel.value = ratio;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    light.setSize(renderer.domElement.width, renderer.domElement.height);
    let width = light.width, height = light.height;
    for (const level of bloomLevels) {
      width = Math.max(1, Math.ceil(width / 4));
      height = Math.max(1, Math.ceil(height / 4));
      level.setSize(width, height);
    }
    diffuseLight.setSize(bloomLevels[0].width, bloomLevels[0].height);
    diffuseMaterial.uniforms.mediumStep.value.set(1.3 / bloomLevels[1].width, 1.3 / bloomLevels[1].height);
    diffuseMaterial.uniforms.broadStep.value.set(1.4 / bloomLevels[2].width, 1.4 / bloomLevels[2].height);
  }
  addEventListener('resize',resize);resize();
  function render() {
    U.uCloudEye.value.copy(camera.position);
    galaxy.worldToLocal(U.uCloudEye.value);
    renderer.setRenderTarget(light);
    renderer.render(scene, camera);
    if (U.uMist.value > 0) {
      let source = light;
      quad.material = downsample;
      for (const level of bloomLevels) {
        downsample.uniforms.source.value = source.texture;
        downsample.uniforms.stepUV.value.set(1 / source.width, 1 / source.height);
        // Gain before 8-bit averaging preserves faint starlight on LDR devices.
        downsample.uniforms.gain.value = !hdr && source === light ? 4 : 1;
        renderer.setRenderTarget(level);
        renderer.render(postScene, postCamera);
        source = level;
      }
      quad.material = diffuseMaterial;
      renderer.setRenderTarget(diffuseLight);
      renderer.render(postScene, postCamera);
    }
    quad.material = finalMat;
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
  }
  function updateMarkers(){
    galaxy.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    const immersive=document.body.classList.contains('immersive');
    const exploring=!heartOpen&&selected<0;
    const heart=$('#universe-heart');
    world.copy(heartPosition);galaxy.localToWorld(world);projected.copy(world).project(camera);
    const heartInView=Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1&&Math.abs(projected.z)<=1;
    heart.hidden=!exploring||immersive||!heartInView;
    heart.style.left=(projected.x*.5+.5)*innerWidth+'px';
    heart.style.top=(-projected.y*.5+.5)*innerHeight+'px';
    // The heart is part of the galaxy even when its navigation button is out of view.
    heartBreath.value=exploring&&!reduced?1:0;
    navigationBreath.value=exploring&&!reduced&&!immersive&&!flight?1:0;
    stars.forEach((star,i)=>{world.copy(star.position);galaxy.localToWorld(world);projected.copy(world).project(camera);const x=(projected.x*.5+.5)*innerWidth,y=(-projected.y*.5+.5)*innerHeight;
      const closeEnough=activeRegion===(star.region??0)||(activeRegion<0&&view.distance<home().distance*.82);
      star.screen={x,y};const visible=closeEnough&&selected<0&&projected.z<1&&projected.z>-1&&x>24&&x<innerWidth-24&&y>90&&y<innerHeight-100;
      projectLights.geometry.attributes.opacity.setX(i,selected===i?1.1:visible?(hovered===i?1.25:.85):0);
      star.button.hidden=!visible;star.button.style.transform=`translate(${x-22}px,${y-22}px)`;star.button.classList.toggle('label-left',x>innerWidth-230);
      if(hovered===i&&visible){tooltip.style.left=clamp(x+25,8,innerWidth-120)+'px';tooltip.style.top=clamp(y-16,8,innerHeight-80)+'px';}
    });
    projectLights.geometry.attributes.opacity.needsUpdate=true;
    const verticalPad=Math.min(170,innerHeight*.18);
    regions.forEach((r,i)=>{world.fromArray(beaconPositions,i*3);galaxy.localToWorld(world);projected.copy(world).project(camera);const x=(projected.x*.5+.5)*innerWidth,y=(-projected.y*.5+.5)*innerHeight;
      r.screen={x,y};r.button.hidden=activeRegion>=0||projected.z>1||projected.z< -1||y<verticalPad||y>innerHeight-verticalPad;
      r.button.hidden=r.button.hidden||x<28||x>innerWidth-28;
      r.button.style.left=x+'px';r.button.style.top=y+'px';
      regionBeacons.geometry.attributes.opacity.setX(i,r.button.hidden||immersive?0:r.button.matches(':hover,:focus-visible,.linked')?1.25:.9);
    });
    regionBeacons.geometry.attributes.opacity.needsUpdate=true;
  }
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;last=performance.now();});
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();visible=false;$('#error').hidden=false;});
  let fpsFrames=0,fpsStart=performance.now(),fps=0;
  function frame(now){requestAnimationFrame(frame);const dt=clamp((now-last)/1000,0,.05);last=now;if(!visible||$('#works-index').open||$('#cinema').open)return;
    const aiming=document.querySelector('.star-target:hover,.region-target:hover,#universe-heart:hover,.star-target:focus-visible,.region-target:focus-visible,#universe-heart:focus-visible');
    rotationMoving=sceneSettings.autoRotate&&!paused&&!reduced&&!flight&&!drag&&!heartOpen&&selected<0&&activeRegion<0&&view.distance>=home().distance*.93&&now>motionHoldUntil&&!aiming&&!document.hidden;
    if(rotationMoving)spin=(spin+dt*rotationSpeed)%(Math.PI*2);
    if(!paused&&!reduced)elapsed+=dt;U.uTime.value=elapsed;galaxy.rotation.y=spin;
    const flowing=sceneSettings.autoRotate&&!paused&&!reduced&&!flight&&!drag&&!heartOpen&&selected<0&&now>motionHoldUntil&&!aiming;
    if(flowing)U.uOrbit.value+=dt*mix(.035,1.,clamp((view.distance-.28)/14.,0,1));
    U.uShear.value = 1.35 * Math.sin(U.uOrbit.value * .012);
    // Ambient cloud flow continues inside a category; project stars remain anchored.
    atmosphere.rotation.y=U.uOrbit.value*.0012;atmosphere.rotation.x=Math.sin(U.uOrbit.value*.025)*.012;
    if(flight){let t=clamp((now-flight.started)/flight.duration,0,1);const e=t*t*t*(t*(t*6-15)+10);for(const k of ['yaw','pitch','distance'])view[k]=mix(flight.from[k],flight.to[k],e);view.pivot.lerpVectors(flight.from.pivot,flight.to.pivot,e);if(t===1){flight=null;document.body.classList.remove('travelling');}}
    else{if(!drag&&!reduced){target.yaw+=velocity.x*dt;target.pitch=clamp(target.pitch+velocity.y*dt,-.05,1.45);velocity.x*=Math.exp(-dt*4.5);velocity.y*=Math.exp(-dt*4.5);}const ease=reduced?1:1-Math.exp(-dt*9);for(const k of ['yaw','pitch','distance'])view[k]=mix(view[k],target[k],ease);view.pivot.lerp(target.pivot,ease);}
    const surveying = !reduced && !drag && !flight && !heartOpen && selected<0 && activeRegion<0 && view.distance>15 && now>motionHoldUntil;
    parallax.x=mix(parallax.x,surveying?cursor.x*.034:0,1-Math.exp(-dt*3));parallax.y=mix(parallax.y,surveying?cursor.y*.018:0,1-Math.exp(-dt*3));
    const yaw=view.yaw+parallax.x,pitch=view.pitch+parallax.y;
    U.uViewDistance.value=view.distance;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*view.distance,Math.sin(pitch)*view.distance,Math.cos(yaw)*Math.cos(pitch)*view.distance).add(view.pivot);camera.lookAt(view.pivot);
    render();updateMarkers();if(++frames===2)$('#loading').hidden=true;
    fpsFrames++;if(now-fpsStart>1500){fps=fpsFrames*1000/(now-fpsStart);fpsStart=now;fpsFrames=0;}
  }
  requestAnimationFrame(frame);
  const particleCount=(()=>{let n=0;scene.traverse(o=>{if(o.isPoints)n+=o.geometry.attributes.position.count;});return n;})();
  window.galaxySample={renderer,scene,camera,uniforms:U,getState:()=>({
    version:18,hdr,particleCount,orbitTime:U.uOrbit.value,paused,elapsed,selected,activeRegion,heartOpen,
    depth:thickness,ambientAngle:atmosphere.rotation.y,renderPasses:U.uMist.value>0?3+bloomLevels.length:2,
    rotation:{angle:spin,moving:rotationMoving,periodSeconds:sceneSettings.rotationMinutes*60},
    flight:!!flight,view:{...view,pivot:view.pivot.toArray()},velocity:{...velocity},
    regions:regions.map(r=>({name:r.name,...r.screen,visible:!r.button.hidden})),
    stars:stars.map(s=>({id:s.id,name:s.name,region:s.region,...s.screen,visible:!s.button.hidden})),frames,fps
  })};
  window.dispatchEvent(new Event('universe:ready'));
})();




