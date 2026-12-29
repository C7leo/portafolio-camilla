import assert from 'node:assert/strict';
import { test } from 'node:test';
import { disposeResources } from '../src/scene/render/disposeResources.js';
import { createFrameLoop } from '../src/scene/render/frameLoop.js';

test('graph disposal releases shared geometry, material, textures and shadows once', () => {
  const calls = [];
  const resource = label => ({ dispose: () => calls.push(label) });
  const texture = { ...resource('texture'), isTexture: true };
  const geometry = resource('geometry');
  const shadow = resource('shadow');
  const material = { ...resource('material'), map: texture, emissiveMap: texture };
  const detachedTexture = resource('unmounted texture');
  const first = { geometry, material: [material], shadow };
  const second = { geometry, material };
  const scene = { traverse: visit => [first, second].forEach(visit), clear: () => calls.push('clear') };
  disposeResources(scene, [detachedTexture, texture]);
  assert.deepEqual(calls.sort(), ['clear', 'geometry', 'material', 'shadow', 'texture', 'unmounted texture']);
});

test('the frame loop pauses a queued frame and resumes without advancing through the pause', t => {
  const frames = new Map();
  let nextFrame = 0;
  const descriptors = new Map();
  function stub(name, value) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value, configurable: true });
  }
  t.after(() => {
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  const motion = { matches: false };
  stub('matchMedia', () => motion);
  stub('requestAnimationFrame', callback => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  stub('cancelAnimationFrame', id => frames.delete(id));
  const deltas = [];
  const loop = createFrameLoop((_, delta) => deltas.push(delta));
  loop.start();
  loop.request();
  assert.equal(frames.size, 1);
  loop.pause();
  loop.request();
  assert.equal(frames.size, 0);
  loop.start();
  assert.deepEqual(deltas, [.016, .016]);
  motion.matches = true;
  loop.pause();
  loop.start();
  assert.equal(deltas.at(-1), 1);
  loop.pause();
});
