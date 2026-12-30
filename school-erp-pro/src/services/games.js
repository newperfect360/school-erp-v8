export const SCHOOL_GAMES = [
  "ॲथलेटिक्स (Athletics)","कबड्डी (Kabaddi)","खो-खो (Kho-Kho)","व्हॉलीबॉल (Volleyball)",
  "क्रिकेट (Cricket)","फुटबॉल (Football)","बॅडमिंटन (Badminton)","टेबल टेनिस (Table Tennis)",
  "बुद्धिबळ (Chess)","कॅरम (Carrom)","कुस्ती (Wrestling)","ज्युडो (Judo)","तायक्वांदो (Taekwondo)",
  "कराटे (Karate)","बॉक्सिंग (Boxing)","वेटलिफ्टिंग (Weightlifting)","पॉवरलिफ्टिंग (Powerlifting)",
  "धनुर्विद्या (Archery)","नेमबाजी (Shooting)","तलवारबाजी (Fencing)","पोहणे (Swimming)",
  "बास्केटबॉल (Basketball)","हँडबॉल (Handball)","हॉकी (Hockey)","टेनिस (Tennis)",
  "सॉफ्टबॉल (Softball)","बेसबॉल (Baseball)","थ्रोबॉल (Throwball)","सेपक टकरा (Sepak Takraw)",
  "मल्लखांब (Mallakhamb)","योगासन (Yogasana)","स्केटिंग (Skating)","सायकलिंग (Cycling)",
  "दोरी उडी (Rope Skipping)","लगोरी (Lagori)","गोळाफेक (Shot Put)","थाळीफेक (Discus)",
  "भालाफेक (Javelin)","लांब उडी (Long Jump)","उंच उडी (High Jump)","रिले शर्यत (Relay)",
  "क्रॉस कंट्री (Cross Country)","वुशू (Wushu)","किक बॉक्सिंग (Kick Boxing)","कबड्डी सर्कल स्टाइल (Circle Kabaddi)","ध्वज फडकवणे / मार्चपास्ट (March Past)","इतर (Other)"
];
export const classKey = s => `${s.className || ""}/${s.division || "A"}`;
export function groupByClass(students) {
  const map = new Map();
  for (const s of students) { const k = classKey(s); if (!map.has(k)) map.set(k, []); map.get(k).push(s); }
  return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true}))
    .map(([key, rows]) => [key, rows.sort((a,b)=>(Number(a.rollNo)||999)-(Number(b.rollNo)||999) || String(a.name).localeCompare(String(b.name)))]);
}
export function listText(title, students) {
  const lines = [title, ""];
  for (const [key, rows] of groupByClass(students)) {
    lines.push(`इयत्ता ${key} (${rows.length})`);
    rows.forEach((s,i)=>lines.push(`${i+1}. ${s.nameMr || s.name} — हजेरी क्र. ${s.rollNo || "-"} — GR ${s.grNo || "-"}`));
    lines.push("");
  }
  lines.push(`एकूण: ${students.length}`);
  return lines.join("\n");
}
export function printList(title, students) {
  const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const sections = groupByClass(students).map(([key, rows]) =>
    `<h2>इयत्ता ${esc(key)} (${rows.length})</h2><table><tr><th>क्र.</th><th>विद्यार्थ्याचे नाव</th><th>हजेरी क्र.</th><th>GR नंबर</th><th>पालक मोबाईल</th><th>सही</th></tr>${
      rows.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.nameMr || s.name)}</td><td>${esc(s.rollNo||"-")}</td><td>${esc(s.grNo||"-")}</td><td>${esc(s.mobile||s.whatsapp||"-")}</td><td></td></tr>`).join("")}</table>`).join("");
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html lang="mr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:sans-serif;margin:24px}table{width:100%;border-collapse:collapse;margin-bottom:20px}th,td{border:1px solid #333;padding:6px;text-align:left}h1{font-size:20px}h2{font-size:16px}</style></head><body><h1>${esc(title)}</h1>${sections}<p>एकूण: ${students.length}</p><script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
  return true;
}
