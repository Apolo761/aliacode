import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const model = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';
const expected = '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb';
const valid = bytes => createHash('sha256').update(bytes).digest('hex') === expected;
const cache = new URL('../node_modules/.cache/', import.meta.url);

async function obtainModel() {
  const file = new URL(expected, cache);
  const local = await readFile(file).catch(() => null);
  if (local && valid(local)) return local;
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(model, { signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error('Cannot fetch EfficientDet, HTTP ' + response.status);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!valid(bytes)) throw new Error('Unexpected model checksum');
      await mkdir(cache, {recursive:true});
      await writeFile(file, bytes);
      return bytes;
    } catch (error) {
      if (attempt >= 2) throw error;
      await delay(900);
    }
  }
}

// Ship one immutable runtime with the site. Visitors never contact a model host.
export async function visionAssets(dir) {
  const out = new URL('vision/v1/', dir);
  await mkdir(out, { recursive: true });
  for (const suffix of ['internal', 'nosimd_internal']) {
    for (const ext of ['js','wasm']) {
      const name = 'vision_wasm_' + suffix + '.' + ext;
      await copyFile(new URL('../node_modules/@mediapipe/tasks-vision/wasm/' + name, import.meta.url), new URL(name, out));
    }
  }
  await writeFile(new URL('detector.tflite', out), await obtainModel());
}
