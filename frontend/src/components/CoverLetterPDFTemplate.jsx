import { Document, Page, StyleSheet, Text } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: {
    padding: 56,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
    color: '#1E293B'
  },
  letter: {
    fontSize: 11,
    lineHeight: 1.6
  }
});

export default function CoverLetterPDFTemplate({ coverLetter }) {
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.letter}>{coverLetter}</Text>
      </Page>
    </Document>
  );
}
