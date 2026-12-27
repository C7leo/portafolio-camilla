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

export function leafTarget(step, index) {
  return step > index + 1 ? 1 : 0;
}
