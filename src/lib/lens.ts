// Print the avenue inside the two facets of the AliaCode A. The displacement
// of each engraved line comes from the luminance of the source photograph.
function develop(image: HTMLImageElement, canvas: HTMLCanvasElement) {
  const ctx=canvas.getContext('2d');
  const source=document.createElement('canvas');
  const sample=source.getContext('2d', {willReadFrequently:true});
  if (!ctx || !sample) return;
  const width=474, height=396;
  source.width=width;
  source.height=height;
  const sw=Math.min(image.naturalWidth, image.naturalHeight * width/height);
  sample.drawImage(image,image.naturalWidth-sw,0,sw,image.naturalHeight,0,0,width,height);
  const photo=sample.getImageData(0,0,width,height).data;
  const value=(x:number,y:number)=>photo[(y*width+x)*4]/255;
  const ratio=Math.min(3,Math.max(1,Math.ceil(canvas.clientWidth*devicePixelRatio/width)));
  canvas.width=width*ratio;
  canvas.height=height*ratio;
  ctx.scale(ratio,ratio);
  ctx.imageSmoothingEnabled=true;
  ctx.fillStyle='#101010';
  ctx.fillRect(0,0,width,height);
  ctx.globalAlpha=.29;
  ctx.drawImage(source,0,0);
  ctx.globalAlpha=1;
  // A restrained negative exposure, with engraved highlights at edges.
  const silver=ctx.createLinearGradient(0,height,width,0);
  silver.addColorStop(0,'#909090');
  silver.addColorStop(.32,'#fafafa');
  silver.addColorStop(.49,'#bbb');
  silver.addColorStop(.73,'#fff');
  silver.addColorStop(1,'#999');
  ctx.strokeStyle=silver;
  // The horizontal lines bend like light trails and pick up the windows and road.
  // Work in sample space. Only the raster resolution varies between devices.
  const size=6;
  const buffer=new Float32Array(width);
  for (let y=-32; y<height+50; y+=3) {
    const row=Math.min(height-1,Math.max(y,0));
    for (let x=0; x<width; x++) {
      const luma=value(x,row);
      buffer[x]=luma;
    }
    ctx.lineWidth=1.02+.34*Math.sin(y*.042);
    ctx.beginPath();
    let intensity=buffer[0]*size;
    for (let x=0; x<width+size; x++) {
      intensity+=(buffer[Math.min(x,width-1)]-buffer[Math.max(0,x-size)]);
      const bend=15*Math.sin(y*.027+x*.028)+7*Math.cos(x*.058-y*.017);
      ctx.lineTo(x-size*.5,y + bend - intensity*3.4);
    }
    ctx.stroke();
  }
  ctx.globalAlpha=.72;
  ctx.fillStyle='white';
  for(let x=2;x<width-2;x+=3){
    for(let y=2;y<height-2;y+=3){
      const gradient=Math.abs(value(x+1,y)-value(x-1,y));
      if(gradient>.11) ctx.fillRect(x,y,1.25,1.25);
    }
  }
  canvas.dataset.ready='';
}

export function engraveCity() {
  const hero=document.querySelector<HTMLElement>('#inicio')!;
  const image=hero.querySelector<HTMLImageElement>('.avenue img')!;
  const canvas=hero.querySelector<HTMLCanvasElement>('.lens')!;
  const glass=hero.querySelector<HTMLElement>('.glass')!;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const mouse=matchMedia('(any-hover:hover) and (any-pointer:fine)');
  function print() {
    if(!image.naturalWidth) return;
    try { develop(image,canvas); } catch { /* The mark and photograph also work without canvas. */ }
  }
  image.addEventListener('load',print);
  if(image.complete) print();

  let frame=0;
  function settle(){
    cancelAnimationFrame(frame);
    glass.style.removeProperty('transform');
    glass.style.removeProperty('--shine');
  }
  hero.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||still.matches||!mouse.matches) return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const x=event.clientX/innerWidth-.5, y=event.clientY/innerHeight-.5;
      glass.style.transform='translate3d('+x*28+'px,'+y*18+'px,0)';
      glass.style.setProperty('--shine', (x*150+45)+'%');
    });
  },{passive:true});
  hero.addEventListener('pointerleave',settle);
  still.addEventListener('change',settle);
}
