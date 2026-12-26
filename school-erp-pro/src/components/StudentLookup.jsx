import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../design/language";
import { notify } from "./Feedback";

import {resolveReference} from '../services/studentReference';
import {readStored} from '../storage';
export const resolveStudentReference=resolveReference;
export default function StudentLookup({ students, onSelect }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(""), [scanning, setScanning] = useState(false), video = useRef(null), stream = useRef(null), timer = useRef(null);
  const stop = () => { clearTimeout(timer.current); stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setScanning(false); };
  useEffect(() => () => { clearTimeout(timer.current); stream.current?.getTracks().forEach(track => track.stop()); }, []);
  const find = input => { const student = resolveStudentReference(input, students,readStored('schoolSettings',{}).tenantId); if (!student) return notify("No unique active student matches this QR / GR reference."); onSelect(student); stop(); };
  const scan = async () => {
    if (!window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) return notify("Camera QR scanning is unsupported here. Use a scanner that types the QR value, or enter GR below.");
    try { setScanning(true); const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }); stream.current = media; if (!video.current) { stop(); return; } video.current.srcObject = media; await video.current.play(); const detector = new window.BarcodeDetector({ formats: ["qr_code"] }); const tick = async () => { if (!stream.current) return; try { const codes = await detector.detect(video.current); if (codes.length) { setValue(codes[0].rawValue); find(codes[0].rawValue); stop(); return; } } catch { /* Try the next decoded frame. */ } timer.current = setTimeout(tick, 300); }; tick(); } catch { stop(); notify("Camera could not be opened. Enter a GR or scanned reference instead."); }
  };
  return <details className="workflow-panel"><summary>{t('Scan QR / auto-fill student','QR स्कॅन करून विद्यार्थी निवडा')}</summary><div className="domain-toolbar"><label>{t('Student QR reference or GR','विद्यार्थ्याचा QR किंवा GR क्रमांक')}<input value={value} onChange={e => setValue(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); find(value); } }} /></label><button type="button" onClick={() => find(value)}>{t('Identify student','विद्यार्थी शोधा')}</button><button type="button" onClick={scan}>{t('Scan camera QR','कॅमेऱ्याने QR स्कॅन करा')}</button></div>{scanning && <div><video ref={video} playsInline muted style={{ width: "100%", maxWidth: 400 }} /><button onClick={stop}>{t('Stop camera','कॅमेरा बंद करा')}</button></div>}</details>;
}
