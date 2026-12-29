import { spread } from '../book/domain/spreadOrder.js';
import { renderMobileIntroduction } from '../features/profile/presentation/introductionMobile.js';

const readers = { [spread.introduction]: renderMobileIntroduction };
export const mobilePage = (step, side) => readers[step](side);
export async function print(step) {
  const { printSpread } = await import('../book/presentation/mobilePrint.js');
  return printSpread(step, mobilePage);
}
