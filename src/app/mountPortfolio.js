import * as cover from '../features/profile/presentation/frontCover.ts';
import { drawPaperFibers } from '../shared/graphics/canvasArtwork.ts';
import { connectThemeControls } from '../shared/theme/themeControls.js';
import { bookmarks, sections } from './sections.js';

export async function mountPortfolio({ language, ...lifecycle }) {
  const coverAssets = cover.prepareFrontCover().then(() => null, error => error);
  const { mountBookScene } = await import('../scene/bookScene.js');
  performance.mark('portfolio:three-module');
  return mountBookScene({
    ...lifecycle,
    subscribeLanguage: language.subscribe,
    connectTheme: connectThemeControls,
    cover,
    coverAssets,
    drawPaperFibers,
    bookmarks,
    sections,
    loadReading: () => import('./mobileReading.js'),
    prepareHandwriting: () => import('../shared/graphics/handwriting').then(module => module.prepareHandwriting()),
  });
}
