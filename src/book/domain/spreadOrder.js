export const spread = {
  introduction: 1,
  about: 2,
  services: 3,
  projects: 4,
  experience: 5,
  contact: 6,
};

export const frontCoverStep = 0;
export const backCoverStep = leafCount => leafCount + 2;

export const usesOriginalMobileSpread = step => step >= spread.about && step <= spread.contact;

export const spansMobileGutter = step => step === spread.about || step === spread.services || step === spread.experience;

export function leafTarget(step, index) {
  return step > index + 1 ? 1 : 0;
}
