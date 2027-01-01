import { useState } from 'react';
import { useLanguage } from '../design/language';
import { downloadFile } from '../services/pdf';
import { parentCards } from '../services/parentContactsFile';

// One Send for a whole class without a group: a WhatsApp broadcast list hides every number from the others.
export default function BroadcastHelp({ message, groups, students }) {
  const { t } = useLanguage(), [note, setNote] = useState('');
  const cards = parentCards(students);
  const copy = async () => { try { await navigator.clipboard.writeText(message); setNote('संदेश कॉपी झाला. WhatsApp मध्ये त्या वर्गाची ब्रॉडकास्ट लिस्ट उघडून चिकटवा आणि Send दाबा.'); } catch { setNote('कॉपी झाले नाही. वरील संदेश दाबून धरा आणि कॉपी करा.'); } };
  const save = () => { downloadFile(new Blob([cards.text], { type: 'text/vcard' }), `Palak_${groups.join('_').replace(/[^\w]+/g, '')}.vcf`); setNote(`${cards.count} पालकांचे संपर्क तयार झाले. फाइल उघडून सर्व संपर्क फोनमध्ये जतन करा.`); };
  return <section className="school-panel workflow-panel broadcast-help"><h2>{t('Broadcast list: one Send', 'ब्रॉडकास्ट लिस्ट: एकदाच Send')}</h2>
    <p>{t('Each parent gets the message separately and cannot see anyone else’s number.', 'प्रत्येक पालकाला संदेश वेगळा जातो. कोणालाही दुसऱ्याचा नंबर दिसत नाही.')}</p>
    <div className="message-actions"><button onClick={copy}>{t('Copy the message', 'संदेश कॉपी करा')}</button></div>
    <details><summary><strong>{t('Make the list (only once)', 'लिस्ट कशी तयार करायची (फक्त एकदाच)')}</strong></summary><ol>
      <li>हे बटण दाबून पालकांचे संपर्क फोनमध्ये जतन करा: <button disabled={!cards.count} onClick={save}>{cards.count} पालकांचे संपर्क</button></li>
      <li>WhatsApp मध्ये नवीन <b>Broadcast list</b> तयार करा, त्या वर्गाचे पालक निवडा आणि लिस्टला वर्गाचे नाव द्या. एका लिस्टमध्ये २५६ पर्यंत पालक.</li>
      <li>पालकांना आधी एकदा "शाळेचा नंबर सेव्ह करा" ही सूचना खालील यादीतून पाठवा. ज्यांनी तुमचा नंबर सेव्ह केला आहे त्यांनाच ब्रॉडकास्ट मिळतो.</li></ol></details>
    <p role="status">{note}</p></section>;
}
