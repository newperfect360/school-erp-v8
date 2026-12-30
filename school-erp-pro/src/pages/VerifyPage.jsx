import { useEffect } from 'react';
import { decodeVerifyPayload } from '../services/verifyQr.js';

// Public page (no login) opened by scanning the QR printed on a school
// document: www.perfectedu.co.in/verify?d=<payload>. It shows the details
// encoded in that QR, exactly as printed on the document, so anyone can
// compare the two. The payload never contains Aadhaar/mobile/DOB.

const formatDate = value => (/^\d{4}-\d{2}-\d{2}$/.test(value || '')
  ? value.split('-').reverse().join('/') : value);

const styles = {
  page: { minHeight: '100vh', background: '#eef3f8', padding: '24px 16px 48px', boxSizing: 'border-box', fontFamily: '"Noto Sans Devanagari","Nirmala UI",Mangal,Roboto,Arial,sans-serif', color: '#1b2b3c' },
  card: { maxWidth: 560, margin: '0 auto', background: '#fff', borderRadius: 16, boxShadow: '0 4px 24px rgba(16,46,80,.14)', padding: '28px 24px', boxSizing: 'border-box' },
  brand: { textAlign: 'center', fontWeight: 700, color: '#102e50', fontSize: 20, margin: 0 },
  title: { textAlign: 'center', fontSize: 24, margin: '14px 0 4px', color: '#102e50' },
  subtitle: { textAlign: 'center', color: '#51606f', margin: '0 0 20px', fontSize: 15 },
  tick: { width: 56, height: 56, borderRadius: '50%', background: '#e6f4ea', color: '#137333', fontSize: 30, lineHeight: '56px', textAlign: 'center', margin: '0 auto' },
  cross: { width: 56, height: 56, borderRadius: '50%', background: '#fce8e6', color: '#b3261e', fontSize: 30, lineHeight: '56px', textAlign: 'center', margin: '0 auto' },
  row: { display: 'flex', gap: 16, padding: '10px 0', borderBottom: '1px solid #e3eaf1' },
  label: { flex: '0 0 38%', color: '#51606f', fontSize: 14 },
  value: { flex: 1, fontWeight: 600, overflowWrap: 'anywhere' },
  note: { marginTop: 20, background: '#f5f8fb', border: '1px solid #d7e2ec', borderRadius: 10, padding: '12px 14px', fontSize: 14, lineHeight: 1.6 },
};

export default function VerifyPage() {
  const details = decodeVerifyPayload(window.location.search);
  useEffect(() => { document.title = 'दस्तऐवज पडताळणी | PerfectEdu'; }, []);

  if (!details) {
    return (
      <div style={styles.page}><main style={styles.card}>
        <p style={styles.brand}>PerfectEdu</p>
        <div style={{ ...styles.cross, marginTop: 20 }}>✕</div>
        <h1 style={styles.title}>पडताळणी माहिती मिळाली नाही</h1>
        <p style={styles.subtitle}>Verification details not found</p>
        <div style={styles.note}>
          हा QR किंवा त्यातील माहिती बरोबर नाही. कृपया छापील दस्तऐवजावरील QR पुन्हा स्कॅन करा,
          किंवा शाळा कार्यालयाशी संपर्क साधा.<br />
          This QR code or its details are not valid. Please scan the QR printed on the
          document again, or contact the school office.
        </div>
      </main></div>
    );
  }

  const classText = [details.className, details.division].filter(Boolean).join(' / ');
  const rows = [
    ['शाळा / School', details.school],
    ['दस्तऐवज / Document', details.doc],
    ['विद्यार्थी / Student', details.name],
    ['इयत्ता / Class', classText],
    ['GR / PEN क्र.', details.grPen],
    ['हजेरी क्र. / Roll No.', details.roll],
    ['दिनांक / Date', formatDate(details.date)],
    ['अनुक्रमांक / Serial No.', details.serial],
    ['इतर तपशील / Other details', details.extra],
  ].filter(([, value]) => value);

  return (
    <div style={styles.page}><main style={styles.card}>
      <p style={styles.brand}>PerfectEdu</p>
      <div style={{ ...styles.tick, marginTop: 20 }}>✓</div>
      <h1 style={styles.title}>दस्तऐवज पडताळणी</h1>
      <p style={styles.subtitle}>Document Verification</p>
      {rows.map(([label, value]) => (
        <div key={label} style={styles.row}>
          <span style={styles.label}>{label}</span>
          <span style={styles.value}>{value}</span>
        </div>
      ))}
      <div style={styles.note}>
        वरील तपशील छापील दस्तऐवजावर असलेल्याप्रमाणेच आहे — तो दस्तऐवजाशी पडताळून पाहा.
        तपशील जुळत नसल्यास किंवा शंका असल्यास शाळा कार्यालयाशी संपर्क साधा.<br />
        The details above are as printed on the document — please compare them with the
        printed copy. If anything does not match, contact the school office.
      </div>
    </main></div>
  );
}
