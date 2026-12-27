const sectionTitles = {
  en: {
    summary: 'Professional Summary',
    experience: 'Professional Experience',
    education: 'Education',
    certifications: 'Certifications',
    trainings: 'Training',
    training: 'Training',
    projects: 'Projects',
    interests: 'Interests',
    skills: 'Skills',
    languages: 'Languages',
    additionalInformation: 'Additional Information',
    technicalSkills: 'Technical Skills'
  },
  fr: {
    summary: 'Profil professionnel',
    experience: 'Expérience professionnelle',
    education: 'Formation',
    certifications: 'Certifications',
    trainings: 'Formations',
    training: 'Formations',
    projects: 'Projets',
    interests: "Centres d'intérêt",
    skills: 'Compétences',
    languages: 'Langues',
    additionalInformation: 'Informations complémentaires',
    technicalSkills: 'Compétences techniques'
  }
};

export const getResumeSectionTitles = (language) => (
  language === 'fr' ? sectionTitles.fr : sectionTitles.en
);
