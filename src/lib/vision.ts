import { trackMetric } from './metrics';

type Box = { category:string; score:number; x:number; y:number; width:number; height:number };
const svg = 'http://www.w3.org/2000/svg';

// MediaPipe uploads images through WebGL even with CPU inference.
// Only probe after a failure so successful runs use the default renderer.
function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

function markers(layer: SVGSVGElement, width: number, height: number, boxes: Box[]) {
  layer.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  const unit = width / (layer.clientWidth < 460 ? 462 : 560);
  const nodes: SVGElement[] = [];
  const labels = boxes.map(b => {
    const group = document.createElementNS(svg,'g');
    const shape = document.createElementNS(svg,'rect');
    const label = document.createElementNS(svg,'text');
    const panel = document.createElementNS(svg,'rect');
    const x = Math.min(b.x,width - 44*unit);
    const y = b.y < 23*unit ? b.y : b.y - 22*unit;
    for (const [node,left,top,w,h] of [
      [shape,b.x,b.y,b.width,b.height],[panel,x,y,44*unit,22*unit]
    ] as const) {
      node.setAttribute('x', String(left));
      node.setAttribute('y', String(top));
      node.setAttribute('width', String(w));
      node.setAttribute('height', String(h));
    }
    shape.setAttribute('class','boundary');
    label.setAttribute('font-size', String(13*unit));
    label.setAttribute('x', String(x + 22*unit));
    label.setAttribute('y', String(y + 16*unit));
    label.setAttribute('text-anchor','middle');
    label.textContent = Math.round(b.score * 100) + '%';
    nodes.push(shape);
    group.append(panel,label);
    return group;
  });
  layer.replaceChildren(...nodes,...labels);
}

export function initVision() {
  const en = document.documentElement.lang === 'en';
  const q = <T extends Element = HTMLElement>(s:string) => document.querySelector<T>(s)!;
  const run = q<HTMLButtonElement>('[data-run]');
  const upload = q<HTMLButtonElement>('[data-upload]');
  const file = q<HTMLInputElement>('#photo');
  const image = q<HTMLImageElement>('#preview');
  const sample = image.src;
  const overlay = q<SVGSVGElement>('[data-overlay]');
  const reset = q<HTMLButtonElement>('[data-reset-image]');
  const state = q('[data-progress]');
  const analysis = q('[data-analysis]');
  const name = q('[data-filename]');
  const scanner = q('.scanner');
  const names = new Map<string,string[]>(en ? [
    ['car',['car','cars']], ['truck',['truck','trucks']], ['bus',['bus','buses']], ['motorcycle',['motorcycle','motorcycles']],
  ] : [
    ['car',['carro','carros']], ['truck',['caminhão','caminhões']], ['bus',['ônibus','ônibus']], ['motorcycle',['moto','motos']],
  ]);
  let blob = '';
  function busy(value:boolean) {
    run.disabled = upload.disabled = reset.disabled = value;
    scanner.toggleAttribute('data-busy',value);
  }
  function clear() {
    analysis.hidden = true;
    overlay.replaceChildren();
    state.textContent = '';
  }
  function setImage(url:string) {
    if (blob) URL.revokeObjectURL(blob);
    blob = url;
    image.src = url || sample;
    name.textContent = blob ? name.dataset.mine! : name.dataset.sample!;
    image.alt = blob ? name.dataset.mine! : name.dataset.alt!;
    reset.hidden = !blob;
    clear();
  }
  function announce(text:string) {
    state.textContent = text;
    if (matchMedia('(max-width: 850px)').matches) scanner.scrollIntoView({block:'nearest'});
  }
  reset.onclick = () => { setImage(''); run.focus({preventScroll:true}); };
  upload.onclick = () => file.click();
  file.onchange = async () => {
    const photo = file.files?.[0];
    file.value = '';
    if (!photo || run.disabled) return;
    clear();
    if (!['image/jpeg','image/webp','image/png'].includes(photo.type) || photo.size > 8*1024*1024) {
      announce(en ? 'Choose a JPG, WebP or PNG up to 8 MB.' : 'Escolha um JPG, WebP ou PNG de até 8 MB.');
      return;
    }
    busy(true);
    const url = URL.createObjectURL(photo);
    try {
      const test = new Image();
      test.src = url;
      await test.decode();
      if (test.naturalHeight * test.naturalWidth > 26000000) throw new Error('Too large');
      setImage(url);
      announce(en ? 'Photo ready. Select Analyze image.' : 'Foto pronta. Clique em Analisar imagem.');
    } catch {
      URL.revokeObjectURL(url);
      announce(en ? 'Cannot read this image. Try a smaller photo.' : 'Não foi possível ler a imagem. Tente uma foto menor.');
    } finally { busy(false); }
  };

  run.onclick = async () => {
    clear();
    busy(true);
    announce(en ? 'Loading the vision model…' : 'Carregando o modelo de visão…');
    try {
      image.loading = 'eager';
      await image.decode();
      const {FilesetResolver,ObjectDetector} = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks('/vision/v1');
      const detector = await ObjectDetector.createFromOptions(vision,{
        baseOptions: {modelAssetPath:'/vision/v1/detector.tflite',delegate:'CPU'},
        scoreThreshold:0.45,maxResults:30,runningMode:'IMAGE',
      });
      try {
        state.textContent = en ? 'Locating vehicles…' : 'Localizando veículos…';
        await new Promise(resolve => setTimeout(resolve, 16));
        // Bound input dimensions, including portrait and high resolution phone photos.
        const canvas = document.createElement('canvas');
        const scale = Math.min(1,1280 / Math.max(image.naturalWidth,image.naturalHeight));
        canvas.width = Math.max(1,Math.round(scale * image.naturalWidth));
        canvas.height = Math.max(1,Math.round(scale * image.naturalHeight));
        canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);
        const boxes:Box[] = [];
        const counts = new Map<string,number>();
        for (const {boundingBox:b,categories:[c]} of detector.detect(canvas).detections) {
          if (!c || !b || !names.has(c.categoryName)) continue;
          const category = c.categoryName;
          boxes.push({category,score:c.score,x:b.originX,y:b.originY,width:b.width,height:b.height});
          counts.set(category,(counts.get(category)||0)+1);
        }
        markers(overlay,canvas.width,canvas.height,boxes);
        q('[data-total]').textContent = String(boxes.length);
        q('[data-classes]').textContent = Array.from(counts,([id,n])=>n+' '+names.get(id)![n===1?0:1]).join(' · ') ||
          (en ? 'Try a clearer view of the vehicles.' : 'Tente uma foto com os veículos mais visíveis.');
        analysis.hidden = false;
        announce('');
        trackMetric('demo','vision');
      } finally { detector.close(); }
    } catch {
      clear();
      if (!hasWebGL()) {
        announce(en ? 'Analysis unavailable. WebGL could not start. Try a different browser or device.' :
          'Análise indisponível. Não foi possível iniciar o WebGL. Tente outro navegador ou dispositivo.');
        return;
      }
      announce(en ? 'Analysis unavailable. Check your connection and try again in a browser with WebAssembly.' :
        'Análise indisponível. Confira a conexão e tente de novo em um navegador com WebAssembly.');
    } finally { busy(false); }
  };
}
