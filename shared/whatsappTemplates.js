// Each school has its own WhatsApp templates: the template name carries the
// school's ID and the approved text carries the school's name as fixed words,
// so one school's message can never go out under another school's name.
// The same list fills the Settings screen (text to paste in Meta) and the
// server (values for the blanks), so the two cannot drift apart.
const OFFICE = 'शाळा कार्यालय';
const END = n => ` पाठवणारे: {{${n}}}, धन्यवाद.`;
const from = v => v.sender || OFFICE;
const CHILD = 'आपला पाल्य {{1}}, इयत्ता {{2}}';

export const TEMPLATE_TYPES = {
  absent: { title: 'अनुपस्थित', text: `${CHILD}, दिनांक {{3}} रोजी शाळेत अनुपस्थित आहे. कृपया अनुपस्थितीचे कारण शाळेला कळवावे.${END(4)}`, values: v => [v.student, v.className, v.date, from(v)], sample: ['नमुना विद्यार्थी', '9/A', '01/01/2027', OFFICE] },
  present: { title: 'उपस्थित', text: `${CHILD}, दिनांक {{3}} रोजी शाळेत उपस्थित आहे.${END(4)}`, values: v => [v.student, v.className, v.date, from(v)], sample: ['नमुना विद्यार्थी', '9/A', '01/01/2027', OFFICE] },
  late: { title: 'उशिरा', text: `${CHILD}, दिनांक {{3}} रोजी शाळेत उशिरा आला/आली आहे.${END(4)}`, values: v => [v.student, v.className, v.date, from(v)], sample: ['नमुना विद्यार्थी', '9/A', '01/01/2027', OFFICE] },
  notice: { title: 'सूचना, गृहपाठ, शुल्क बाकी', text: `विद्यार्थी {{1}} यांच्यासाठी शाळेची सूचना: {{2}} अधिक माहितीसाठी शाळेशी संपर्क साधा.${END(3)}`, values: v => [v.student, v.text, from(v)], sample: ['नमुना विद्यार्थी', 'उद्या शाळेत पालक सभा आहे.', OFFICE] },
  document: { title: 'दाखला, पावती, हॉल तिकीट', header: 'PDF', text: `विद्यार्थी {{1}} यांचे शालेय कागदपत्र सोबत जोडले आहे. {{2}} अधिक माहितीसाठी शाळेशी संपर्क साधा.${END(3)}`, values: v => [v.student, v.text, from(v)], sample: ['नमुना विद्यार्थी', 'बोनाफाईड दाखला.', OFFICE] },
  result: { title: 'निकाल पत्रक', header: 'PDF', text: `${CHILD} यांचे {{3}} परीक्षेचे निकाल पत्रक सोबत जोडले आहे. गुण: {{4}}. निकाल: {{5}}.${END(6)}`, values: v => [v.student, v.className, v.exam, v.marks, v.result, from(v)], sample: ['नमुना विद्यार्थी', '9/A', 'प्रथम सत्र', '450/600', 'उत्तीर्ण', OFFICE] },
  activity: { title: 'उपक्रम फोटो', header: 'फोटो', text: `शाळेतील कार्यक्रमाचे छायाचित्र सोबत जोडले आहे: {{1}}${END(2)}`, values: v => [v.details, from(v)], sample: ['विज्ञान प्रदर्शन (01/01/2027).', OFFICE] },
  exam: { title: 'परीक्षा पेपर आठवण', text: `${CHILD} यांचा {{3}} परीक्षेचा {{4}} पेपर दिनांक {{5}} रोजी आहे. वेळ: {{6}}. कृपया विद्यार्थ्याला वेळेत शाळेत पाठवा.${END(7)}`, values: v => [v.student, v.className, v.exam, v.subject, v.date, v.time, from(v)], sample: ['नमुना विद्यार्थी', '9/A', 'प्रथम सत्र', 'गणित', '01/01/2027', 'सकाळी 10:00', OFFICE] },
};

// gbs-school -> gbs_school. Meta allows only a-z, 0-9 and _ in template names.
export const schoolKey = schoolId => String(schoolId || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
export const templateName = (schoolId, type) => { const key = schoolKey(schoolId); return key && TEMPLATE_TYPES[type] ? `${key}_${type}` : ''; };
export const templateText = (schoolName, type) => `शाळा: ${String(schoolName || '').replace(/\s+/g, ' ').trim()}. आदरणीय पालक, ${TEMPLATE_TYPES[type].text}`;
export const schoolTemplates = (schoolId, schoolName) => Object.entries(TEMPLATE_TYPES).map(([type, item]) => ({ type, title: item.title, header: item.header || '', sample: item.sample, name: templateName(schoolId, type), text: templateText(schoolName, type) }));
