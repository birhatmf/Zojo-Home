import fs from "node:fs";
const D=import.meta.dirname+"/", M=process.argv[2]==="mobil",W=M?1400:2600,H=M?1900:1080,N=W*H,CX=M?700:1880,BX=M?60:-10,BY=M?830:70,SEP=M?8.4:7,GX=BX+10,GY=BY-70;
const tone=new Float32Array(N).fill(1), ang=new Float32Array(N), lab=new Int32Array(N), ink2=new Uint8Array(N), edge=new Float32Array(N);
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
function blur(src,w,h,r){const t=new Float32Array(w*h),o=new Float32Array(w*h);for(let k=0;k<2;k++){const s=k?o:src;for(let y=0;y<h;y++){let a=0;for(let x=-r;x<=r;x++)a+=s[y*w+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[y*w+x]=a/(2*r+1);a+=s[y*w+Math.min(w-1,x+r+1)]-s[y*w+Math.max(0,x-r)]}}for(let x=0;x<w;x++){let a=0;for(let y=-r;y<=r;y++)a+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=a/(2*r+1);a+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}}return o}
// ---------- arka fon: yumuşak yatay tarama, kenarlara doğru kaybolur
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
  const row=(Math.imul((y/SEP|0)+3,2654435761)>>>0)/4294967296-.5, n=Math.sin(x*.009+y*.013)*.04+Math.sin(x*.0037)*.05+row*.16;
  const e=M?Math.hypot((x-700)/760,(y-1000)/960):Math.hypot((x-1290)/1390,(y-600)/560);
  const g=Math.hypot((x-GX-640)/(M?640:900),(y-GY-560)/470);
  tone[i]=.64+.20*ss(.3,1.15,g)+.3*ss(.62,1.0,e+n); ang[i]=0; lab[i]=1;
  if(y-GY>985){const f=Math.hypot((x-GX-(M?560:640))/(M?600:640),(y-GY-990)/60); tone[i]=Math.min(tone[i],.42+.6*ss(.2,1,f))}}
// ---------- bulut: küreler
const C=[CX,520]; const puffs=[];
const ring=(rx,ry,n,r0,r1,ph)=>{for(let k=0;k<n;k++){const a=ph+2*Math.PI*k/n; puffs.push([C[0]+rx*Math.cos(a)+(rnd()-.5)*50,C[1]+ry*Math.sin(a)+(rnd()-.5)*36,r0+(r1-r0)*rnd()])}};
ring(560,385,17,105,165,.1); ring(500,330,13,120,170,.5);
if(!M)puffs.push([1290,300,95],[1215,265,62],[1330,400,110],[1350,520,110],[1300,700,85],[2450,330,85]);
const puffLab=new Int32Array(N);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){let best=-1,bz=0;for(let k=0;k<puffs.length;k++){const p=puffs[k],dx=x-p[0],dy=y-p[1],q=p[2]*p[2]-dx*dx-dy*dy;if(q>0){const z=Math.sqrt(q)+Math.hypot(p[0]-C[0],(p[1]-C[1])*1.4)*.25;if(z>bz){bz=z;best=k}}}
  if(best<0)continue;const i=y*W+x,p=puffs[best],nx=(x-p[0])/p[2],ny=(y-p[1])/p[2],nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
  puffLab[i]=1000+best;lab[i]=1000+best;const l=clamp(-nx*.45-ny*.7+nz*.55);tone[i]=.735+.42*l;ang[i]=Math.atan2(nx,-ny)+.0;ink2[i]=1}
// ---------- fotoğraf
const pw=1122,ph=1402,pg=new Float32Array(new Uint8Array(fs.readFileSync(D+"photo.gray")).slice().buffer.byteLength);{const b=fs.readFileSync(D+"photo.gray");for(let i=0;i<b.length;i++)pg[i]=b[i]/255}
const loc=blur(pg,pw,ph,70),S=1.0,PX=CX-561,PY=62,CY=212;
const lum=(u,v)=>{const x=clamp(u,0,pw-1.01),y=clamp(v,0,ph-1.01),a=x|0,b=y|0,f=x-a,g=y-b,i=b*pw+a;return (pg[i]*(1-f)+pg[i+1]*f)*(1-g)+(pg[i+pw]*(1-f)+pg[i+pw+1]*f)*g};
const s1=blur(pg,pw,ph,1);const gx=new Float32Array(pw*ph),gy=new Float32Array(pw*ph);
for(let y=1;y<ph-1;y++)for(let x=1;x<pw-1;x++){const i=y*pw+x;gx[i]=s1[i+1]-s1[i-1];gy[i]=s1[i+pw]-s1[i-pw]}
const E1=blur(gx.map((v,i)=>v*v),pw,ph,5),F1=blur(gx.map((v,i)=>v*gy[i]),pw,ph,5),G1=blur(gy.map(v=>v*v),pw,ph,5);
const dA=blur(pg,pw,ph,1),dB=blur(pg,pw,ph,3);
const shape=(x,y)=>{const dx=(x-C[0])/545,dy=(y-C[1])/405;const a=Math.atan2(dy,dx);const r=Math.pow(Math.pow(Math.abs(dx),2.6)+Math.pow(Math.abs(dy),2.6),1/2.6);return r+.035*Math.sin(a*9+1)+.02*Math.sin(a*17)};
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=shape(x,y);if(q>1)continue;const u=(x-PX)/S,v=(y-PY)/S+CY;if(u<0||v<0||u>=pw||v>=ph)continue;const i=y*W+x,j=(v|0)*pw+(u|0);
  let t=lum(u,v);t=clamp(t+(t-loc[j])*.55);t=Math.pow(ss(.04,.93,t),.85);t=.06+.97*t;const f=ss(.80,1,q);
  tone[i]=t*(1-f)+(1.02)*f; ink2[i]=0; lab[i]=2;
  let e=.5*Math.atan2(2*F1[j],E1[j]-G1[j])+Math.PI/2;const coh=Math.hypot(E1[j]-G1[j],2*F1[j])/(E1[j]+G1[j]+1e-4),str=E1[j]+G1[j];
  const w=ss(.25,.6,coh)*ss(.00015,.0009,str);const base=.0; // düz alanlar (gök, deniz) yatay
  const cx=Math.cos(2*e)*w+Math.cos(2*base)*(1-w),cy=Math.sin(2*e)*w+Math.sin(2*base)*(1-w);ang[i]=.5*Math.atan2(cy,cx);
  const dog=dA[j]-.985*dB[j];edge[i]=ss(.012,.05,-dog+.0)*(1-f)*.95}
// ---------- tezgâh
const bw=1500,bh=1000;const bt=fs.readFileSync(D+"beauty.rgba"),uvb=fs.readFileSync(D+"uv.f32"),uv=new Float32Array(uvb.buffer,uvb.byteOffset,bw*bh*4);
const id=i=>uv[i*4+3]>.5?Math.round(uv[i*4+2]*100):0;
const va=new Float32Array(bw*bh).fill(NaN);
for(let y=1;y<bh-1;y++)for(let x=1;x<bw-1;x++){const i=y*bw+x,k=id(i);if(!k)continue;const g=(a,b)=>{if(id(a)!==k||id(b)!==k)return 0;const d=uv[a*4+1]-uv[b*4+1];return Math.abs(d)>.03?0:d};const a=g(i+1,i-1),b=g(i+bw,i-bw);if(Math.abs(a)+Math.abs(b)>1e-5)va[i]=Math.atan2(-a,b)}
// boş yön piksellerini komşudan doldur
for(let p=0;p<6;p++)for(let y=1;y<bh-1;y++)for(let x=1;x<bw-1;x++){const i=y*bw+x;if(!id(i)||!Number.isNaN(va[i]))continue;for(const n of[i-1,i+1,i-bw,i+bw])if(id(n)===id(i)&&!Number.isNaN(va[n])){va[i]=va[n];break}}
for(let y=2;y<bh-2;y++)for(let x=2;x<bw-2;x++){const X=x+BX,Y=y+BY;if(X<0||Y<0||X>=W||Y>=H)continue;const i=y*bw+x,al=bt[i*4+3]/255,o=Y*W+X,k=id(i);
  if(!k){if(al>.02&&ink2[o]===0&&lab[o]!==2)tone[o]=Math.min(tone[o],1-al*.75);continue}
  const fade=k>500?1-ss(M?1060:1140,M?1310:1430,x):1;if(M&&lab[o]!==1)continue; if(fade<.03)continue; if(k>500&&fade<1&&(lab[o]===2))continue;
  let t=bt[i*4]/255;t=k>500?.3+1.0*ss(.3,.98,t):.02+1.02*ss(.2,.86,t);
  if(fade<1){t=t*fade+(1-fade)*1.02}
  tone[o]=t;lab[o]=3000+k*4;ink2[o]=k>500?1:0;ang[o]=Number.isNaN(va[i])?0:va[i];
  // kenarlar: nesne sınırı ve yüzey köşesi
  let e=0;for(const n of[i+1,i+bw]){if(id(n)!==k)e=1;else if(Math.abs(uv[n*4]-uv[i*4])+Math.abs(uv[n*4+1]-uv[i*4+1])>.05)e=Math.max(e,.75);else if(!Number.isNaN(va[n])&&!Number.isNaN(va[i])){const d=Math.abs(Math.sin(va[n]-va[i]));if(d>.35)e=Math.max(e,.7)}}
  edge[o]=e*fade; if(e){edge[o+1]=Math.max(edge[o+1],e*.8*fade);edge[o+W]=Math.max(edge[o+W],e*.8*fade)}}
// bulut dış çizgileri
for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(lab[i]>=3000||lab[i]===2)continue;const p=puffLab[i];if(p!==puffLab[i+1]||p!==puffLab[i+W]){if(lab[i+1]===2||lab[i+W]===2)continue;for(const n of[i,i+1,i+W]){edge[n]=Math.max(edge[n],.9);if(puffLab[n]||p)ink2[n]=1}}}
// ---------- eşit aralıklı oyma çizgileri
const A=[new Float32Array(N),new Float32Array(N)];
const stamp=(x,y,r,k)=>{const R=Math.ceil(r+1),x0=x|0,y0=y|0;for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++){const X=x0+a,Y=y0+b;if(X<0||Y<0||X>=W||Y>=H)continue;const c=clamp(r+.5-Math.hypot(X-x,Y-y)),i=Y*W+X;if(c>A[k][i])A[k][i]=c}};
function layer(sep,rot,lo,hi,maxw){const cs=sep,gw=Math.ceil(W/cs),gh=Math.ceil(H/cs),grid=Array.from({length:gw*gh},()=>[]);
  const near=(x,y,d,L)=>{const a=x/cs|0,b=y/cs|0,d2=d*d;for(let j=Math.max(0,b-1);j<=Math.min(gh-1,b+1);j++)for(let i=Math.max(0,a-1);i<=Math.min(gw-1,a+1);i++)for(const p of grid[j*gw+i])if(p[2]===L&&(p[0]-x)**2+(p[1]-y)**2<d2)return true;return false};
  const T=(x,y)=>tone[(y|0)*W+(x|0)];const ok=(x,y,L)=>x>=1&&y>=1&&x<W-1&&y<H-1&&lab[(y|0)*W+(x|0)]===L&&T(x,y)<hi+.03;
  const run=(sx,sy)=>{const L=lab[(sy|0)*W+(sx|0)];if(!ok(sx,sy,L)||near(sx,sy,sep*.92,L))return null;const pts=[];for(const dir of[1,-1]){let x=sx,y=sy,pa=null;const part=[];for(let s=0;s<1400;s++){let a=ang[(y|0)*W+(x|0)]+rot;let dx=Math.cos(a),dy=Math.sin(a);if(pa===null){dx*=dir;dy*=dir}else if(dx*pa[0]+dy*pa[1]<0){dx=-dx;dy=-dy}if(pa&&dx*pa[0]+dy*pa[1]<.55)break;pa=[dx,dy];x+=dx*1.2;y+=dy*1.2;if(!ok(x,y,L)||near(x,y,sep*.5,L))break;part.push([x,y,L])}if(dir===1)pts.push(...part.reverse(),[sx,sy,L]);else pts.push(...part)}if(pts.length<5)return null;for(const p of pts)grid[(p[1]/cs|0)*gw+(p[0]/cs|0)].push(p);return pts};
  const draw=pts=>{const n=pts.length;const w0=.9+.2*rnd();for(let i=0;i<n;i++){const[x,y]=pts[i],t=T(x,y);const d=clamp((hi-t)/(hi-lo));if(d<=.01)continue;const tp=Math.min(1,Math.min(i,n-1-i)/7+.25);const r=(.28+maxw*Math.pow(d,.85))*w0*tp;stamp(x,y,r,ink2[(y|0)*W+(x|0)])}};
  const q=[];const push=pts=>{for(let i=0;i<pts.length;i+=6){const[x,y]=pts[i],b=pts[Math.min(i+1,pts.length-1)],a=pts[Math.max(0,i-1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;q.push([x-dy/l*sep,y+dx/l*sep],[x+dy/l*sep,y-dx/l*sep])}};
  let c=0;for(let y=2;y<H;y+=sep)for(let x=2+(rnd()*sep);x<W;x+=sep){q.push([x,y]);while(q.length){const[a,b]=q.pop();if(a<1||b<1||a>=W-1||b>=H-1)continue;const r=run(a,b);if(r){draw(r);push(r);c++}}}return c}
console.log("çizgi",layer(SEP,0,.12,.95,2.35),layer(SEP*1.03,1.05,.05,.50,1.75),layer(SEP*1.09,-.75,0,.24,1.6));
for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(edge[i]>.05){const k=ink2[i];A[k][i]=Math.max(A[k][i],edge[i])}}
// kenarlarda kaybolma
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,f=ss(0,M?20:50,x)*ss(0,M?20:30,W-x)*(M&&y>1040?ss(20,260,W-x):1)*ss(0,36,y)*ss(0,30,H-y);A[0][i]*=f;A[1][i]*=f}
for(const k of[0,1])fs.writeFileSync(D+`ink${k}${M?"-mobil":""}.gray`,Buffer.from(A[k].map(v=>Math.round(v*255))));
