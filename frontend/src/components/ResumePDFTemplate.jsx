import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';

// Create styles for the PDF
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 30,
    fontFamily: 'Helvetica',
  },
  header: {
    marginBottom: 10,
  },
  name: {
    fontSize: 24,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
    marginBottom: 5,
  },
  contact: {
    fontSize: 10,
    textAlign: 'center',
    color: '#333333',
  },
  section: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: '#CCCCCC',
    borderBottomStyle: 'solid',
    paddingBottom: 1,
    textTransform: 'uppercase',
  },
  content: {
    fontSize: 10,
    lineHeight: 1.5,
  },
  bulletPoint: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  bullet: {
    width: 15,
    fontSize: 10,
  },
  bulletText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 1.5,
  }
});

// Helper to parse simple markdown lists
const renderInlineMarkdown = (text) => {
  const parts = String(text).split(/(\*\*.*?\*\*|__.*?__|\*.*?\*)/g);

  return parts.map((part, index) => {
    const isBold = /^\*\*.*\*\*$/.test(part) || /^__.*__$/.test(part);
    const content = isBold || /^\*.*\*$/.test(part) ? part.slice(isBold ? 2 : 1, isBold ? -2 : -1) : part;

    return isBold ? (
      <Text key={index} style={{ fontFamily: 'Helvetica-Bold' }}>{content}</Text>
    ) : content;
  });
};
 
const renderMarkdownText = (text) => {
  if (!text) return null;

  const lines = text.split('\n');
  return lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return null;

    // Check if it's a list item
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      return (
        <View key={index} style={styles.bulletPoint}>
          <Text style={styles.bullet}>•</Text>
          <Text style={styles.bulletText}>{renderInlineMarkdown(trimmed.substring(2))}</Text>
        </View>
      );
    }

    // Check if it's a bold header (like **Job Title**)
    // We do a simple fallback by just removing ** for now, 
    // or rendering it in a View if we want bold.
    let content = trimmed;
    content = content.replace(/\*\*(.*?)\*\*/g, '$1'); // Strip bold for simplicity in basic text
    content = content.replace(/__(.*?)__/g, '$1');
    content = content.replace(/\*(.*?)\*/g, '$1');

    // Ignore markdown headers inside sections to keep it clean
    if (trimmed.startsWith('### ')) {
      return <Text key={index} style={{ ...styles.content, fontFamily: 'Helvetica-Bold', marginTop: 5 }}>{trimmed.substring(4)}</Text>;
    }
    if (trimmed.startsWith('## ')) {
      return <Text key={index} style={{ ...styles.content, fontFamily: 'Helvetica-Bold', marginTop: 8 }}>{trimmed.substring(3)}</Text>;
    }
    if (trimmed.startsWith('# ')) return null; // handled in titles

    return <Text key={index} style={styles.content}>{renderInlineMarkdown(content)}</Text>;
  });
};

const ensureString = (val) => {
  if (Array.isArray(val)) {
    if (val.length > 0 && typeof val[0] === 'object' && val[0] !== null) {
      return val.map(item => {
        const name = item.name || item.language || '';
        const prof = item.proficiency || item.level || '';
        return prof ? `${name} (${prof})` : name;
      }).filter(Boolean).join(', ');
    }
    return val.join(', ');
  }
  if (typeof val === 'object' && val !== null) {
    return Object.values(val).filter(Boolean).join(' | ');
  }
  return String(val || '');
};

const ResumePDFTemplate = ({ resumeData, language = 'en' }) => {
  if (!resumeData) return null;
  const labels = language === 'fr'
    ? {
        email: 'Courriel',
        phone: 'Téléphone',
        website: 'Site web',
        summary: 'Profil professionnel',
        experience: 'Expérience professionnelle',
        education: 'Formation',
        certificationsTrainings: 'Certifications et formations',
        projects: 'Projets',
        skills: 'Compétences',
        languages: 'Langues'
      }
    : {
        email: 'Email',
        phone: 'Phone',
        website: 'Website',
        summary: 'Professional Summary',
        experience: 'Professional Experience',
        education: 'Education',
        certificationsTrainings: 'Certifications & Trainings',
        projects: 'Projects',
        skills: 'Skills',
        languages: 'Languages'
      };

  // Handle case where we still got a string (legacy)
  const isString = typeof resumeData === 'string';
  if (isString) {
    return (
      <Document>
        <Page size="A4" style={styles.page}>
          <View style={styles.section}>
            {renderMarkdownText(resumeData)}
          </View>
        </Page>
      </Document>
    );
  }

  const { name, email, phone, linkedin, github, website, summary, experience, education, certifications, trainings, skills, projects, languages } = resumeData;

  const contactStr = [
    email ? `${labels.email}: ${email}` : null,
    phone ? `${labels.phone}: ${phone}` : null,
    linkedin ? `LinkedIn: ${linkedin}` : null,
    github ? `GitHub: ${github}` : null,
    website ? `${labels.website}: ${website}` : null
  ].filter(Boolean).join(' | ');

  return (
    <Document>
      <Page size="A4" style={styles.page}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.name}>{ensureString(name)}</Text>
          <Text style={styles.contact}>{contactStr}</Text>
        </View>

        {/* Summary */}
        {summary && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.summary}</Text>
            <Text style={styles.content}>{ensureString(summary)}</Text>
          </View>
        )}

        {/* Experience */}
        {experience && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.experience}</Text>
            {Array.isArray(experience) ? experience.map((item, idx) => {
              if (typeof item === 'string') return renderMarkdownText(item);
              return (
                <React.Fragment key={idx}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2, marginTop: idx === 0 ? 0 : 6 }}>
                    <Text style={{ ...styles.content, fontFamily: 'Helvetica-Bold' }}>
                      {item.role || item.title} {item.company ? `, ${item.company}` : ''}
                    </Text>
                    <Text style={{ ...styles.content, color: '#666666' }}>
                      {[item.location, item.duration].filter(Boolean).join(' | ')}
                    </Text>
                  </View>
                  {item.responsibilities && Array.isArray(item.responsibilities) ? (
                    <>
                      {item.responsibilities.map((resp, rIdx) => (
                        <View key={rIdx} style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>{resp}</Text>
                        </View>
                      ))}
                      {item.skills && (
                        <View style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>
                            <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                            {Array.isArray(item.skills) ? item.skills.join(', ') : item.skills}
                          </Text>
                        </View>
                      )}
                    </>
                  ) : item.responsibilities ? (
                    <>
                      {renderMarkdownText(String(item.responsibilities))}
                      {item.skills && (
                        <View style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>
                            <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                            {Array.isArray(item.skills) ? item.skills.join(', ') : item.skills}
                          </Text>
                        </View>
                      )}
                    </>
                  ) : null}
                </React.Fragment>
              );
            }) : renderMarkdownText(ensureString(experience))}
          </View>
        )}

        {/* Education */}
        {education && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.education}</Text>
            {Array.isArray(education) ? education.map((item, idx) => {
              if (typeof item === 'string') return renderMarkdownText(item);
              return (
                <React.Fragment key={idx}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2, marginTop: idx === 0 ? 0 : 5 }}>
                    <Text style={{ ...styles.content, fontFamily: 'Helvetica-Bold' }}>
                      {item.degree || item.title}
                    </Text>
                    <Text style={{ ...styles.content, color: '#666666' }}>
                      {[item.location, item.duration].filter(Boolean).join(' | ')}
                    </Text>
                  </View>
                  {item.institution && (
                    <Text style={{ ...styles.content, color: '#333333' }}>
                      {item.institution}
                    </Text>
                  )}
                </React.Fragment>
              );
            }) : renderMarkdownText(ensureString(education))}
          </View>
        )}

        {/* Certifications & Trainings */}
        {(certifications && (Array.isArray(certifications) ? certifications.length > 0 : Boolean(certifications))) || 
         (trainings && (Array.isArray(trainings) ? trainings.length > 0 : Boolean(trainings))) ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.certificationsTrainings}</Text>
            {certifications && Array.isArray(certifications) && certifications.map((item, idx) => (
              <View key={`cert-${idx}`} style={styles.bulletPoint}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.bulletText}>{item}</Text>
              </View>
            ))}
            {certifications && !Array.isArray(certifications) && renderMarkdownText(String(certifications))}
            {trainings && Array.isArray(trainings) && trainings.map((item, idx) => (
              <View key={`train-${idx}`} style={styles.bulletPoint}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.bulletText}>{item}</Text>
              </View>
            ))}
            {trainings && !Array.isArray(trainings) && renderMarkdownText(String(trainings))}
          </View>
        ) : null}
        {/* Projects */}
        {projects && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.projects}</Text>
            {Array.isArray(projects) ? projects.map((item, idx) => {
              if (typeof item === 'string') return renderMarkdownText(item);
              return (
                <React.Fragment key={idx}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2, marginTop: idx === 0 ? 0 : 5 }}>
                    <Text style={{ ...styles.content, fontFamily: 'Helvetica-Bold' }}>
                      {item.name}
                    </Text>
                    <Text style={{ ...styles.content, color: '#666666' }}>
                      {[item.duration].filter(Boolean).join(' | ')}
                    </Text>
                  </View>
                  {item.description && Array.isArray(item.description) ? (
                    <>
                      {item.description.map((desc, dIdx) => (
                        <View key={dIdx} style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>{desc}</Text>
                        </View>
                      ))}
                      {(item.technologies || item.skills) && (
                        <View style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>
                            <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                            {Array.isArray(item.technologies || item.skills) ? (item.technologies || item.skills).join(', ') : (item.technologies || item.skills)}
                          </Text>
                        </View>
                      )}
                    </>
                  ) : item.description ? (
                    <>
                      <Text style={{ ...styles.content, color: '#333333', marginBottom: (item.technologies || item.skills) ? 4 : 0 }}>
                        {item.description}
                      </Text>
                      {(item.technologies || item.skills) && (
                        <View style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>
                            <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                            {Array.isArray(item.technologies || item.skills) ? (item.technologies || item.skills).join(', ') : (item.technologies || item.skills)}
                          </Text>
                        </View>
                      )}
                    </>
                  ) : null}
                </React.Fragment>
              );
            }) : renderMarkdownText(ensureString(projects))}
          </View>
        )}
        {/* Skills */}
        {skills && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.skills}</Text>
            <Text style={styles.content}>{ensureString(skills)}</Text>
          </View>
        )}

        {/* Languages */}
        {languages && (Array.isArray(languages) ? languages.length > 0 : Boolean(languages)) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.languages}</Text>
            <Text style={styles.content}>{ensureString(languages)}</Text>
          </View>
        )}
      </Page>
    </Document>
  );
};

export default ResumePDFTemplate;
