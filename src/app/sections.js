import { cvCopy } from '../features/contact/domain/contactContent.ts';
import { spread } from '../book/domain/spreadOrder.js';

// Label, destination, adhesive face and translucent ink for both presentations.
export const bookmarks = [
  ['About', 'Sobre mí', spread.about, 'front', '#37dacf'],
  ['Services', 'Servicios', spread.services, 'back', '#bb9af9'],
  ['Projects', 'Proyectos', spread.projects, 'front', '#ff8397'],
  ['Experience', 'Experiencia', spread.experience, 'front', '#75a7ff'],
  ['Contact', 'Contacto', spread.contact, 'back', '#ffdc5e'],
];

export const sections = {
  [spread.introduction]: {
    mirrored: false,
    async load() {
      const { drawIntroductionSpread } = await import('../features/profile/presentation/introductionSpread');
      return { draw: drawIntroductionSpread };
    },
  },
  [spread.about]: {
    async load() {
      const { prepareArtwork, drawAboutSpread } = await import('../features/profile/presentation/aboutSpread');
      await prepareArtwork();
      return { draw: drawAboutSpread };
    },
  },
  [spread.services]: {
    async load() {
      const { prepareServices, drawServicesSpread } = await import('../features/services/presentation/servicesSpread');
      await prepareServices();
      return { draw: drawServicesSpread };
    },
  },
  [spread.projects]: {
    async load() {
      const { prepareProjects, drawProjectsSpread, projectLinks } = await import('../features/projects/presentation/projectsSpread');
      await prepareProjects();
      return { draw: drawProjectsSpread, links: projectLinks };
    },
  },
  [spread.experience]: {
    async load() {
      const [{ prepareExperience, drawExperienceSpread }, { createExperiencePins }] = await Promise.all([
        import('../features/experience/presentation/experienceSpread'),
        import('../features/experience/presentation/experiencePins'),
      ]);
      await prepareExperience();
      return { draw: drawExperienceSpread, decorate: context => createExperiencePins({ ...context, step: spread.experience }) };
    },
  },
  [spread.contact]: {
    async load() {
      const page = await import('../features/contact/presentation/contactSpread');
      await page.prepareContact();
      return { draw: page.drawContactSpread, contact: { links: [...page.contactLinks, page.emailLink], cv: cvCopy } };
    },
  },
};
