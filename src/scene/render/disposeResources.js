export function disposeResources(scene, extraTextures = []) {
  const resources = new Set(extraTextures);
  scene.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    if (object.shadow) resources.add(object.shadow);
    for (const material of [object.material].flat()) {
      if (!material) continue;
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) resources.add(value);
      }
    }
  });
  for (const resource of resources) resource.dispose();
  scene.clear();
}
