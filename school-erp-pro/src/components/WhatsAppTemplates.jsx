import { useState } from 'react';
import { useLanguage } from '../design/language';
import { schoolTemplates } from '../../../shared/whatsappTemplates.js';

// Ready text for Meta: this school's own template names, with its name fixed in the text.
export default function WhatsAppTemplates({ schoolId, schoolName, phoneIds = [] }) {
  const { t } = useLanguage();
  const [note, setNote] = useState('');
  const rows = schoolTemplates(schoolId, schoolName);
  const copy = async (value, label) => {
    try { await navigator.clipboard.writeText(value); setNote(t('Copied: ', 'कॉपी झाले: ') + label); }
    catch { setNote(t('Press and hold the text to copy it.', 'मजकूर दाबून धरा आणि कॉपी करा.')); }
  };
  const name = type => rows.find(r => r.type === type).name;
  const server = [['WHATSAPP_SCHOOL_IDS', schoolId], ...(phoneIds.length ? [['WHATSAPP_PHONE_NUMBER_IDS', phoneIds.join(',')]] : []), ['WHATSAPP_ACTIVITY_TEMPLATE', name('activity')], ['WHATSAPP_EXAM_TEMPLATE', name('exam')]];
  return <section className="school-panel workflow-panel whatsapp-templates">
    <h2>{t("This school's WhatsApp templates", 'शाळेचे WhatsApp टेम्पलेट')}</h2>
    {!schoolName ? <p>{t('Save the school name first.', 'आधी शाळेचे नाव भरून जतन करा.')}</p> : <>
      <p>{t('Each school has its own template names, and its name is fixed in the text. In Meta choose category Utility and language Marathi, then paste these.', 'प्रत्येक शाळेचे टेम्पलेट वेगळे आहे आणि मजकुरात शाळेचे नाव कायम आहे. Meta मध्ये Category "Utility" व Language "Marathi" निवडा आणि खालील नाव व मजकूर जसाच्या तसा टाका.')}</p>
      {rows.map(row => <details key={row.name}><summary><strong>{row.title}</strong> · <code>{row.name}</code></summary>
        {row.header && <p>{t('Header: ', 'Header: ')}{row.header}</p>}
        <p lang="mr" className="template-text">{row.text}</p>
        <p>{t('Sample values: ', 'Meta ने विचारलेली उदाहरणे: ')}{row.sample.map((value, i) => `{{${i + 1}}} ${value}`).join(' · ')}</p>
        <button onClick={() => copy(row.name, row.name)}>{t('Copy name', 'नाव कॉपी करा')}</button> <button onClick={() => copy(row.text, row.title)}>{t('Copy text', 'मजकूर कॉपी करा')}</button>
      </details>)}
      <details><summary><strong>{t('Values for Vercel', 'Vercel मध्ये भरायची माहिती')}</strong></summary>
        <p>{t('Add the last two only after Meta approves those templates. Never enter the token here.', 'शेवटच्या दोन किंमती Meta ने ते टेम्पलेट मंजूर केल्यावरच भरा. Token येथे कधीही टाकू नका.')}</p>
        {server.map(([key, value]) => <p key={key}><code>{`${key} = ${value}`}</code> <button onClick={() => copy(value, key)}>{t('Copy value', 'किंमत कॉपी करा')}</button></p>)}
      </details>
      <p role="status">{note}</p></>}
  </section>;
}
