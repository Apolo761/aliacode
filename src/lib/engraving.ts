type Pen = CanvasRenderingContext2D;
const { sin, cos, exp, PI } = Math;
const turn = 2 * PI;
const bell = (x: number) => exp(-x * x);

// A fixed grain keeps individual fibres in register as the pupil contracts.
function grain(i: number) {
  const n = sin(i * 71.621) * 17193.17;
  return n - Math.floor(n);
}

function ink(gradient: CanvasGradient, stops: number[]) {
  stops.forEach((alpha, i) => gradient.addColorStop(i / (stops.length - 1), 'rgba(255,255,255,' + alpha + ')'));
  return gradient;
}

function iris(pen: Pen, drift: number) {
  pen.translate(300, 250);
  const pupil = 59 + 43 * drift;
  const rim = 221 - 15 * drift;
  const fibre = ink(pen.createRadialGradient(0, 0, pupil, 0, 0, rim),
    [0.18, 0.95, 0.44, 0.96, 1, 0.81, 0.9, 0.52, 0.18, 0]);
  const collar = (a: number) => pupil + (rim - pupil) *
    (0.305 + 0.042 * sin(8*a) + 0.028 * cos(17*a) + 0.02 * sin(36*a + 1.7*sin(11*a)) + 0.012 * sin(93*a));
  const twist = (a: number) => 0.064 * sin(5*a + 1.4*cos(4*a)) + 0.017 * sin(19*a) + 0.16 * drift;

  // Fan each vein into a fork at the scalloped edge of the collarette.
  pen.strokeStyle = fibre;
  for (let i = 0; i < 374; i++) {
    const a = turn * (i + 0.37 * grain(i)) / 374;
    const light = 0.67 + 0.19*cos(a-1.1) + 0.14*sin(9*a + cos(4*a));
    const groove = (0.5 + 0.5*cos(26*a + 1.7*sin(9*a) + 2.8*sin(5*a))) ** 4;
    const b = a + twist(a);
    const c = b + 0.074*sin(6*a) - 0.15 * drift;
    const root = pupil + 1 + 9*grain(i+10);
    const joint = collar(a) + 6*grain(i+84);
    const tip = rim - 14*grain(i+50) - 6*cos(15*a);
    const s = joint + 0.36*(tip-joint);
    const t = joint + 0.74*(tip-joint);
    const curl = 0.047*sin(20*a) + 0.025*sin(39*a);
    pen.globalAlpha = light * (0.47 + 0.53*grain(i+17)) * (1 - 0.86*groove);
    pen.lineWidth = 0.48 + 1.45 * grain(i+74);
    pen.beginPath();
    pen.moveTo(root*cos(a), root*sin(a));
    pen.bezierCurveTo(
      (root+16)*cos(a), (root+16)*sin(a),
      (joint-12)*cos(b+curl), (joint-12)*sin(b+curl),
      joint*cos(b), joint*sin(b));
    pen.bezierCurveTo(
      s*cos(b-curl), s*sin(b-curl), t*cos(c+curl/2), t*sin(c+curl/2), tip*cos(c), tip*sin(c));
    pen.stroke();
    const end = s + (tip-s)*grain(i+28);
    pen.lineWidth = 0.46 + grain(i+57);
    pen.globalAlpha = 0.32 + 0.61*grain(i+34);
    pen.beginPath();
    pen.moveTo(joint*cos(b),joint*sin(b));
    pen.quadraticCurveTo(s*cos(b+curl),s*sin(b+curl),end*cos(c+0.022),end*sin(c+0.022));
    pen.stroke();
  }

  // A fine irregular lace, then broken concentric furrows fading into the limbus.
  pen.strokeStyle = '#fff';
  for (let i = 0; i < 6; i++) {
    pen.globalAlpha = i === 1 ? 0.85 : 0.38;
    pen.lineWidth = i === 1 ? 1.45 : 0.69;
    pen.beginPath();
    for (let j = 0; j <= 756; j++) {
      const a = turn*j/756;
      const b = a + twist(a) + 0.005*sin(76*a + i);
      const r = collar(a) + (i-1)*2.9 + 2.7*sin(i+125*a);
      pen.lineTo(r*cos(b),r*sin(b));
    }
    pen.stroke();
  }
  for (let i = 0; i < 97; i++) {
    const angle = turn*grain(i+88);
    pen.globalAlpha = 0.12 + 0.4*grain(i+12);
    pen.lineWidth = 0.4 + 0.85*grain(i+11);
    pen.beginPath();
    pen.arc(0, 0, rim - 57 * grain(i+73) ** 1.8, angle, angle + 0.06 + 0.69*grain(i+18));
    pen.stroke();
  }
  for (const r of [pupil, pupil+3, rim, rim+3]) {
    pen.globalAlpha = r === pupil ? 0.85 : 0.32;
    pen.lineWidth = r === pupil ? 1.3 : 0.7;
    pen.beginPath();
    pen.arc(0, 0, r, 0, turn);
    pen.stroke();
  }
}

// Three partials with a shared amplitude envelope. The phase spread draws
// narrow bright folds at the peaks and leaves the open intervals legible.
function voice(pen: Pen, drift: number) {
  const tone = ink(pen.createLinearGradient(10,0,590,0), [0, 0.67, 1, 0.74, 1, 1, 0.8, 1, 0.65, 0]);
  pen.strokeStyle = tone;
  const samples = Array.from({ length: 291 }, (_,i) => {
    const u = i/290;
    const envelope = sin(PI*u) * (48 + 170*bell((u-0.485)/0.174) +
      90*bell((u-0.215)/0.082) + 130*bell((u-0.803)/0.095));
    const phase = 3.43*turn*(u-0.49) + 0.32*sin(2*turn*u) - 1.25*drift;
    const amplitude = envelope * (1 - drift*(0.54 + 0.17*cos(turn*u)));
    const axis = 250 + sin(PI*u)*14*sin(turn*u-0.5);
    return { x: 10+580*u, phase, amplitude, axis };
  });
  for (const [lines, scale, phase, spread, intensity] of [
    [23, 0.84, -2.63, 0.89, 0.45],
    [17, 0.55, 2.07, 0.92, 0.57],
    [47, 1, 0, 1.44, 1],
  ]) {
    for (let i = 0; i < lines; i++) {
      const u = 2*i/(lines-1) - 1;
      const level = 0.84 + 0.13*cos(PI*u) - 0.08*u;
      const shift = phase + spread*u;
      const bright = (1+cos(5.2*u + 0.93))/2;
      pen.lineWidth = 0.77 + 0.83*bright + (i === 0 || i === lines-1 ? 0.65 : 0);
      pen.globalAlpha = intensity * (0.56 + 0.44*bright);
      pen.beginPath();
      for (const s of samples) {
        const a = s.phase + shift;
        const y = sin(a) + 0.085*sin(2*a+u) - 0.042*sin(3*a-0.6);
        pen.lineTo(s.x, s.axis + scale*level*s.amplitude*y);
      }
      pen.stroke();
    }
  }
}

// A cut through a demand field. Draw from front to back and keep the upper
// envelope at each column so hidden hillsides leave clean negative space.
function peaks(pen: Pen, drift: number) {
  const horizon = new Float32Array(301).fill(Infinity);
  const tone = ink(pen.createLinearGradient(14,0,586,0), [0.08,0.68,1,0.75,1,0.87,1,0.48,0.1]);
  pen.strokeStyle = tone;
  for (let i = 74; i >= 0; i--) {
    const depth = i/74;
    const origin = 126 - depth*112;
    const gain = 1 - drift*(0.68 + 0.16*sin(depth*turn));
    const back = 174 + 232*depth;
    const left = bell((depth-0.5)/0.23);
    const high = bell((depth-0.32)/0.23);
    const right = bell((depth-0.675)/0.18);
    const front = bell((depth-0.86)/0.16);
    pen.globalAlpha = 0.58 + 0.42*sin(PI*depth);
    pen.lineWidth = i%9 === 0 ? 1.86 : 0.88 + 0.47*sin(PI*depth);
    pen.beginPath();
    let visible = false;
    for (let j = Math.ceil(origin/2); j <= (origin+460)/2; j++) {
      const u = (2*j-origin)/460;
      const h = 151*left*bell((u-0.22+0.08*sin(turn*depth))/0.136) +
        226*high*bell((u-0.524-0.046*sin(2*turn*depth))/0.123) +
        164*right*bell((u-0.795+0.18*(depth-0.675))/0.125) +
        76*front*bell((u-0.475-0.08*cos(turn*depth))/0.183);
      const ripple = 9*sin(turn*(1.7*u + 0.8*depth)) + 5*cos(turn*(2.3*u-1.9*depth));
      const y = back + 60*u - gain*(h+ripple);
      if (y >= horizon[j]) {
        visible = false;
        continue;
      }
      horizon[j] = y;
      if (visible) pen.lineTo(j*2, y);
      else pen.moveTo(j*2, y);
      visible = true;
    }
    pen.stroke();
  }
}

export function engrave(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const draw = canvas.dataset.engraving === 'vision' ? iris : canvas.dataset.engraving === 'sales' ? voice : peaks;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now();
  let last = -Infinity;
  const frame = (time: number) => {
    const elapsed = Math.max(0, time-start);
    const done = elapsed >= 1150 || reduced.matches || document.hidden;
    if (!done) requestAnimationFrame(frame);
    if (!done && time-last < 30) return;
    last = time;
    pen.setTransform(2,0,0,2,0,0);
    pen.clearRect(0,0,600,500);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    draw(pen, done ? 0 : (1-elapsed/1150) ** 3);
  };
  frame(start);
}
