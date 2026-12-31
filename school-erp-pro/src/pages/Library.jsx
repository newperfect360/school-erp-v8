import {useSharedRecords} from "../backend/useSharedRecords";
import {lifecycleActive} from '../services/studentLifecycle';
import { useLanguage } from "../design/language";
import StudentLookup from "../components/StudentLookup";
import StudentTickPicker from "../components/StudentTickPicker";
import { useState } from "react";
import { readStored, localDate } from "../storage";
import { availableUnits, validateLoan } from "../services/lending";
import { exportRows, parseStudentFile } from "../services/excel";
import { planBookImport } from "../services/libraryImport";
import { PageHeading, EmptyState } from "../design/SchoolUI";
import { notify } from "../components/Feedback";
import {queueMessages} from "../services/messageStore";
import {renderMessage,defaultWorkflow} from "../services/messageWorkflow";
import { qrImage } from "../qr";

export default function Library({onNavigate}) {
  const { t } = useLanguage();
  const [studentRows]=useSharedRecords("students","erp_pro_students");const students=studentRows.filter(lifecycleActive);
  const [books, saveBooks, connection] = useSharedRecords("library","erp_pro_library_books"), [loans, saveLoans] = useSharedRecords("library","erp_pro_library_loans",{kind:"loan"});
  const [form, setForm] = useState({ bookId: "", name: "", author: "", copies: "1", shelf: "" }), [loan, setLoan] = useState({ studentId: "", itemRef: "", quantity: "1", dueDate: "" }), [query, setQuery] = useState(""), [studentFilter, setStudentFilter] = useState(""), [fineRate, setFineRate] = useState("0"), [tickStudents, setTickStudents] = useState([]), [tickBook, setTickBook] = useState(""), [importStatus, setImportStatus] = useState("");
  const legacy = (connection.shared?[]:readStored("erp_pro_library", [])).map(item => ({ id: `legacy:${item.id}`, bookId: item["Book ID"], name: item["पुस्तकाचे नाव"], author: item["लेखक"], copies: Number(item["Available Copies"] || 0), shelf: item["Shelf / Rack"], legacy: true }));
  const catalog = [...books.filter(book=>!book.archivedAt), ...legacy];
  const normalizedLoans = loans.map(l => ({ ...l, itemRef: l.itemRef || l.bookRef || (catalog.filter(b => b.bookId === l.bookId).length === 1 ? catalog.find(b => b.bookId === l.bookId).id : "unresolved") }));
  const available = book => availableUnits(book, normalizedLoans, book.id);
  const addBook = async () => {
    if (!form.bookId.trim() || !form.name.trim() || !Number.isInteger(Number(form.copies)) || Number(form.copies) <= 0) return notify("Book ID, title and positive whole-number copies are required.");
    if ([...books,...legacy].some(b => b.id !== form.id && String(b.bookId).toLowerCase() === form.bookId.trim().toLowerCase())) return notify("Book ID already exists in a catalog.");
    const previous=books.find(book=>book.id===form.id);
    if(previous && Number(form.copies)<Number(previous.copies)-available(previous))return notify("Copies cannot be less than outstanding loans.");
    const next={...form,bookId:form.bookId.trim(),copies:Number(form.copies),id:form.id||crypto.randomUUID()};
    if (await saveBooks(form.id ? books.map(book=>book.id===form.id?next:book) : [...books,next])) setForm({ bookId: "", name: "", author: "", copies: "1", shelf: "" });
  };
  const importBooks = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const { rows } = await parseStudentFile(file);
      const plan = planBookImport(rows, [...books, ...legacy]);
      if (!plan.books.length) { setImportStatus(`नवीन पुस्तके नाहीत — ${plan.duplicates} आधीच आहेत (duplicate), ${plan.invalid} अपूर्ण ओळी.`); return; }
      const added = plan.books.map(book => ({ ...book, id: crypto.randomUUID() }));
      if (await saveBooks([...books, ...added])) {
        const message = `${added.length} पुस्तके आयात झाली. ${plan.duplicates} duplicate वगळली, ${plan.invalid} अपूर्ण ओळी वगळल्या.`;
        setImportStatus(message); notify(message);
      }
    } catch (error) { setImportStatus(error.message); notify(error.message); }
  };
  const issue = async () => {
    const book = catalog.find(b => b.id === (tickBook || loan.itemRef));
    const chosen = tickStudents.length ? students.filter(s => tickStudents.includes(s.id)) : students.filter(s => s.id === loan.studentId);
    if (!book) return notify("पुस्तकावर खूण करा.");
    if (!chosen.length) return notify("विद्यार्थ्यांवर खूण करा.");
    const qty = Number(loan.quantity) || 1;
    const error = validateLoan({ ...loan, studentId: chosen[0].id, itemRef: book.id, quantity: String(qty * chosen.length) }, available(book), localDate());
    if (error) return notify(error);
    const newLoans = chosen.map(student => ({ studentId: student.id, itemRef: book.id, quantity: qty, dueDate: loan.dueDate, id: crypto.randomUUID(), bookId: book.bookId, bookName: book.name, student: student.name, studentMr: student.nameMr || "", className: student.className, division: student.division, rollNo: student.rollNo || "", grNo: student.grNo, issueDate: localDate(), returned: false }));
    if (await saveLoans([...loans, ...newLoans])) { setLoan({ studentId: "", itemRef: "", quantity: "1", dueDate: "" }); setTickStudents([]); setTickBook(""); notify(`पुस्तक दिले — ${chosen.length} विद्यार्थी.`); }
  };
  const returned = async id => {const l=loans.find(l=>l.id===id);if(!l||l.returned)return;if(await saveLoans(loans.map(l => l.id === id ? { ...l, returned: true, returnDate: localDate() } : l)))try{if(!connection.shared)queueMessages([{type:"Library Return",studentId:l.studentId,key:`library-return:${id}`,details:{Book:l.bookName||l.bookId}}])}catch(e){notify(e.message)}};
  const visible = catalog.filter(b => Object.values(b).join(" ").toLowerCase().includes(query.toLowerCase())), history = loans.filter(l => !studentFilter || l.studentId === studentFilter);
  return <div className="core-page"><p role="status">{connection.status}</p><PageHeading eyebrow="A CULTURE OF READING" title="School library" description="Books, borrowers and the next good read. Both existing catalogs remain available without migration." /><StudentLookup students={students} onSelect={s => setLoan({ ...loan, studentId: s.id })} /><section className="school-panel workflow-panel"><h3>Book Master</h3><div className="form-grid">{[["Book ID / Barcode", "bookId"], ["Book title", "name"], ["Author", "author"], ["Total Copies", "copies"], ["Shelf / Rack", "shelf"]].map(([label, key]) => <label key={key}>{t(label)}<input type={key === "copies" ? "number" : "text"} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}</div><button onClick={addBook}>{t("Save book")}</button>{form.id && <button onClick={async()=>setForm({bookId:"",name:"",author:"",copies:"1",shelf:""})}>Cancel book edit</button>}
    <p><strong>एकूण पुस्तके: {catalog.length}</strong></p>
    <div className="form-grid"><label>CSV / Excel मधून पुस्तके आयात करा<input type="file" accept=".csv,.xlsx,.xls" onChange={importBooks} /></label></div>
    <p>फाइलमध्ये bookId, name, author, copies, shelf हे स्तंभ असावेत (subject, pages, publisher, price, purchaseDate असल्यास तेही जतन होतात). आधीच असलेला Book ID पुन्हा घेतला जात नाही.</p>
    <button onClick={async () => exportRows([{ bookId: "", name: "", author: "", copies: 1, shelf: "", subject: "", pages: "", publisher: "", price: "", purchaseDate: "" }], "library-book-import-template.csv")}>आयातीचा नमुना डाउनलोड करा</button>
    {importStatus && <p role="status">{importStatus}</p>}</section>
    <section className="school-panel workflow-panel"><h3>पुस्तक वितरण — विद्यार्थी व पुस्तक निवडा</h3>
    <StudentTickPicker students={students} selected={tickStudents} onChange={setTickStudents} label="वर्ग निवडा, हजेरी क्रमांकानुसार विद्यार्थ्यांवर खूण करा" />
    <p><strong>पुस्तक निवडा (खूण करा)</strong></p>
    <div className="check-grid">{catalog.map(b => <label key={b.id}><input type="checkbox" checked={tickBook===b.id} disabled={available(b)<=0} onChange={e=>setTickBook(e.target.checked?b.id:"")} />{b.bookId} · {b.name} ({available(b)} उपलब्ध)</label>)}</div>
    {!catalog.length && <p>आधी वरील पुस्तक नोंदणीत पुस्तके जोडा.</p>}
    <div className="form-grid"><label>{t("Quantity")}<input type="number" value={loan.quantity} onChange={e => setLoan({ ...loan, quantity: e.target.value })} /></label><label>{t("Due Date")}<input type="date" value={loan.dueDate} onChange={e => setLoan({ ...loan, dueDate: e.target.value })} /></label></div>
    <button onClick={issue}>पुस्तक द्या ({tickStudents.length} विद्यार्थी)</button></section>
    <div className="domain-toolbar"><label>Search book / barcode<input value={query} onChange={e => setQuery(e.target.value)} /></label><button onClick={async () => exportRows(visible.map(b => ({ ...b, available: available(b) })), "library-books.xlsx")}>Export books</button><button onClick={async () => exportRows(history, "library-loans.csv")}>Export loans CSV</button></div>{visible.length ? <div className="record-grid">{visible.map(b => <article className="school-panel workflow-panel" key={b.id}><h3>{b.name}</h3><p>{b.author} · {b.bookId} · {b.shelf}</p>{(b.subject || b.publisher || b.pages || b.price) && <p>{[b.subject, b.publisher, b.pages ? `${b.pages} पृष्ठे` : "", b.price ? `₹${b.price}` : ""].filter(Boolean).join(" · ")}</p>}<p>{available(b)} / {b.copies} available {b.legacy ? "· Original catalog (preserved)" : ""}</p><img src={qrImage(`schoolerp:book:v1:${encodeURIComponent(b.id)}`)} alt={`Book reference ${b.bookId}`} width="70" height="70" />{!b.legacy && <div><button onClick={async()=>setForm({...b,copies:String(b.copies)})}>Edit book</button><button onClick={async()=>{if(normalizedLoans.some(l=>l.itemRef===b.id&&!l.returned))return notify("Return outstanding loans before deleting this book.");if(!window.confirm("Archive this book? Loan history will be retained."))return;if(await saveBooks(books.map(book=>book.id===b.id?{...book,archivedAt:new Date().toISOString()}:book)) && form.id===b.id)setForm({bookId:"",name:"",author:"",copies:"1",shelf:""});}}>Delete book</button></div>}</article>)}</div> : <EmptyState icon="book" title="A library full of possibility" description="Register a book to begin lending, or clear your search." />}
    <section className="school-panel workflow-panel"><h3>पुस्तके दिलेल्या विद्यार्थ्यांची यादी (Issue / Return)</h3><div className="domain-toolbar"><label>Student filter<select aria-label="Student filter" value={studentFilter} onChange={e => setStudentFilter(e.target.value)}><option value="">All / legacy loans</option>{students.map(s => <option key={s.id} value={s.id}>{s.name} · {s.grNo}</option>)}</select></label><label>Fine estimate per overdue day (₹)<input type="number" min="0" value={fineRate} onChange={e => setFineRate(e.target.value)} /></label></div><p>Fine is an estimate, not a payment record. Legacy name-only loans remain visible in All; they are never guessed into a student account.</p>{history.length ? <div className="table-scroll"><table><thead><tr><th>{t("Student")}</th><th>{t("Book")}</th><th>Issue / due</th><th>Overdue / fine estimate</th><th>Return</th></tr></thead><tbody>{history.map(l => { const days = Math.max(0, Math.floor((Date.parse(l.returnDate || localDate()) - Date.parse(l.dueDate)) / 86400000)) || 0; return <tr key={l.id}><td>{l.studentMr || l.student} · इयत्ता {l.className || "-"}/{l.division || ""} · हजेरी {l.rollNo || "-"} · GR {l.grNo || "Legacy"}</td><td>{l.bookId}</td><td>{l.issueDate} / {l.dueDate}</td><td>{days} days · ₹{(days * Math.max(0, Number(fineRate) || 0)).toFixed(2)}</td><td><button onClick={async()=>{const s=students.find(s=>s.id===l.studentId);if(!s)return notify("Resolve this legacy loan to a student first.");onNavigate("Communications",{initialStudentIds:[s.id],initialMessage:renderMessage(l.returned?"Library Return":"Library Issue",s,{Book:l.bookName||l.bookId,"Due Date":l.dueDate},readStored("erp_pro_message_settings",defaultWorkflow))})}}>Prepare parent message</button>{l.returned ? l.returnDate : <button onClick={async () => returned(l.id)}>{t("Return book")}</button>}</td></tr>; })}</tbody></table></div> : <p>No lending history for this selection.</p>}</section></div>;
}
