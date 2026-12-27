import * as THREE from 'three';
import { surfaceMapUrl } from './surfacePaths';

export function createSurfaceTextures(loader, onLoadError) {
  function texture(directory, channel, repeat = 1) {
    const path = surfaceMapUrl(directory, channel);
    const map = loader.load(path, undefined, undefined, () => onLoadError(path, map));
    map.colorSpace = channel === 'Color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeat, repeat);
    return map;
  }

  function material(directory, repeat) {
    return new THREE.MeshStandardMaterial({
      map: texture(directory, 'Color', repeat),
      normalMap: texture(directory, 'NormalGL', repeat),
      roughnessMap: texture(directory, 'Roughness', repeat),
    });
  }

  return { texture, material };
}
