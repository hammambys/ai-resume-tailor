import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

// Create styles for the PDF
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    paddingVertical: 20,
    paddingHorizontal: 30,
    fontFamily: 'Helvetica',
  },
  header: {
    marginBottom: 5,
    paddingBottom: 3,
    borderBottomWidth: 2,
    borderBottomColor: '#1D4ED8',
  },
  name: {
    fontSize: 26,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'left',
    color: '#0F172A',
    marginBottom: 2,
  },
  contact: {
    fontSize: 9.5,
    textAlign: 'left',
    color: '#475569',
    lineHeight: 1.5,
  },
  section: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: '#1D4ED8',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    borderBottomWidth: 0.6,
    borderBottomColor: '#CBD5E1',
    paddingBottom: 2,
    marginBottom: 5,
  },
  entryTitle: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    lineHeight: 1.45,
  },
  entryMeta: {
    fontSize: 9.5,
    color: '#475569',
    lineHeight: 1.4,
    marginBottom: 1,
  },
  content: {
    fontSize: 10.5,
    lineHeight: 1.55,
    color: '#1F2937',
  },
  bulletText: {
    fontSize: 10.5,
    lineHeight: 1.55,
    marginBottom: 2,
    color: '#1F2937',
  },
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
      return <Text key={index} style={styles.bulletText}>- {renderInlineMarkdown(trimmed.substring(2))}</Text>;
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
      return <Text key={index} style={{ ...styles.content, fontFamily: 'Helvetica-Bold', marginTop: 1 }}>{trimmed.substring(4)}</Text>;
    }
    if (trimmed.startsWith('## ')) {
      return <Text key={index} style={{ ...styles.content, fontFamily: 'Helvetica-Bold', marginTop: 2 }}>{trimmed.substring(3)}</Text>;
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

const hasContent = (value) => (
  Array.isArray(value) ? value.length > 0 : Boolean(value)
);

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
        certifications: 'Certifications',
        trainings: 'Formations',
        projects: 'Projets',
        skills: 'Compétences',
        languages: 'Langues',
        interests: "Centres d'intérêt"
      }
    : {
        email: 'Email',
        phone: 'Phone',
        website: 'Website',
        summary: 'Professional Summary',
        experience: 'Professional Experience',
        education: 'Education',
        certifications: 'Certifications',
        trainings: 'Training',
        projects: 'Projects',
        skills: 'Skills',
        languages: 'Languages',
        interests: 'Interests'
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

  const { name, email, phone, linkedin, github, website, summary, experience, education, certifications, trainings, skills, projects, languages, interests } = resumeData;

  const contactItems = [
    email ? `${labels.email}: ${email}` : null,
    phone ? `${labels.phone}: ${phone}` : null,
    linkedin ? `LinkedIn: ${linkedin}` : null,
    github ? `GitHub: ${github}` : null,
    website ? `${labels.website}: ${website}` : null
  ].filter(Boolean);

  return (
    <Document>
      <Page size="A4" style={styles.page}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.name}>{ensureString(name)}</Text>
          {contactItems.length > 0 && (
            <Text style={styles.contact}>{contactItems.join(' | ')}</Text>
          )}
        </View>

        {/* Summary */}
        {summary && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.summary}</Text>
            <Text style={styles.content}>{ensureString(summary)}</Text>
          </View>
        )}

        {/* Experience */}
        {hasContent(experience) && (
          <View style={styles.section} wrap>
            <Text style={styles.sectionTitle}>{labels.experience}</Text>
            {Array.isArray(experience) ? experience.map((item, idx) => {
              if (typeof item === 'string') {
                return <View key={idx} wrap>{renderMarkdownText(item)}</View>;
              }
              return (
                <View key={idx} style={{ marginBottom: 4 }} wrap>
                  <Text style={{ ...styles.entryTitle, marginTop: idx === 0 ? 0 : 4 }}>
                    {[item.role || item.title, item.company].filter(Boolean).join(' - ')}
                  </Text>
                  {[item.location, item.duration].filter(Boolean).length > 0 && (
                    <Text style={styles.entryMeta}>
                      {[item.location, item.duration].filter(Boolean).join(' | ')}
                    </Text>
                  )}
                  {item.responsibilities && Array.isArray(item.responsibilities) ? (
                    <>
                      {item.responsibilities.map((resp, rIdx) => (
                        <Text key={rIdx} style={styles.bulletText}>- {resp}</Text>
                      ))}
                      {item.skills && (
                        <Text style={styles.bulletText}>
                          <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                          {Array.isArray(item.skills) ? item.skills.join(', ') : item.skills}
                        </Text>
                      )}
                    </>
                  ) : item.responsibilities ? (
                    <>
                      {renderMarkdownText(String(item.responsibilities))}
                      {item.skills && (
                        <Text style={styles.bulletText}>
                          <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                          {Array.isArray(item.skills) ? item.skills.join(', ') : item.skills}
                        </Text>
                      )}
                    </>
                  ) : null}
                </View>
              );
            }) : renderMarkdownText(ensureString(experience))}
          </View>
        )}

        {/* Education */}
        {hasContent(education) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.education}</Text>
            {Array.isArray(education) ? education.map((item, idx) => {
              if (typeof item === 'string') return renderMarkdownText(item);
              return (
                <React.Fragment key={idx}>
                  <Text style={{ ...styles.entryTitle, marginTop: idx === 0 ? 0 : 4 }}>
                    {[item.degree || item.title, item.institution].filter(Boolean).join(' - ')}
                  </Text>
                  {[item.location, item.duration].filter(Boolean).length > 0 && (
                    <Text style={styles.entryMeta}>
                      {[item.location, item.duration].filter(Boolean).join(' | ')}
                    </Text>
                  )}
                </React.Fragment>
              );
            }) : renderMarkdownText(ensureString(education))}
          </View>
        )}

        {/* Certifications */}
        {hasContent(certifications) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.certifications}</Text>
            {Array.isArray(certifications)
              ? certifications.map((item, idx) => <Text key={idx} style={styles.bulletText}>- {ensureString(item)}</Text>)
              : renderMarkdownText(String(certifications))}
          </View>
        )}

        {/* Training */}
        {hasContent(trainings) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.trainings}</Text>
            {Array.isArray(trainings)
              ? trainings.map((item, idx) => <Text key={idx} style={styles.bulletText}>- {ensureString(item)}</Text>)
              : renderMarkdownText(String(trainings))}
          </View>
        )}
        {/* Projects */}
        {hasContent(projects) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.projects}</Text>
            {Array.isArray(projects) ? projects.map((item, idx) => {
              if (typeof item === 'string') return renderMarkdownText(item);
              return (
                <React.Fragment key={idx}>
                  <Text style={{ ...styles.entryTitle, marginTop: idx === 0 ? 0 : 4 }}>
                    {item.name}
                  </Text>
                  {item.duration && <Text style={styles.entryMeta}>{item.duration}</Text>}
                  {item.description && Array.isArray(item.description) ? (
                    <>
                      {item.description.map((desc, dIdx) => (
                        <Text key={dIdx} style={styles.bulletText}>- {desc}</Text>
                      ))}
                      {(item.technologies || item.skills) && (
                        <Text style={styles.bulletText}>
                          <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                          {Array.isArray(item.technologies || item.skills) ? (item.technologies || item.skills).join(', ') : (item.technologies || item.skills)}
                        </Text>
                      )}
                    </>
                  ) : item.description ? (
                    <>
                      <Text style={{ ...styles.content, color: '#333333', marginBottom: (item.technologies || item.skills) ? 1 : 0 }}>
                        {item.description}
                      </Text>
                      {(item.technologies || item.skills) && (
                        <Text style={styles.bulletText}>
                          <Text style={{ fontFamily: 'Helvetica-Bold' }}>{labels.skills}: </Text>
                          {Array.isArray(item.technologies || item.skills) ? (item.technologies || item.skills).join(', ') : (item.technologies || item.skills)}
                        </Text>
                      )}
                    </>
                  ) : null}
                </React.Fragment>
              );
            }) : renderMarkdownText(ensureString(projects))}
          </View>
        )}
        {hasContent(skills) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.skills}</Text>
            <Text style={styles.content}>{ensureString(skills)}</Text>
          </View>
        )}
        {/* Languages */}
        {hasContent(languages) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.languages}</Text>
            <Text style={styles.content}>{ensureString(languages)}</Text>
          </View>
        )}
        {hasContent(interests) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.interests}</Text>
            {Array.isArray(interests)
              ? interests.map((item, index) => <Text key={index} style={styles.bulletText}>- {ensureString(item)}</Text>)
              : renderMarkdownText(ensureString(interests))}
          </View>
        )}
      </Page>
    </Document>
  );
};

export default ResumePDFTemplate;
