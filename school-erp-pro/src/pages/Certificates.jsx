import { useState } from "react";
import SchoolFormats from "./SchoolFormats";
import { useLanguage } from "../design/language";

// प्रमाणपत्र केंद्र: pick the certificate first, then class, then student.
const CERTIFICATES = [
  ["Bonafide Certificate", "बोनाफाईड प्रमाणपत्र"],
  ["Leaving Certificate", "शाळा सोडल्याचा दाखला (TC)"],
  ["Character Certificate", "चारित्र्य प्रमाणपत्र"],
  ["Study Certificate", "शिक्षण प्रमाणपत्र"],
  ["Attendance Certificate", "उपस्थिती प्रमाणपत्र"],
  ["Sports Certificate", "क्रीडा प्रमाणपत्र"],
  ["Achievement Certificate", "गौरव प्रमाणपत्र"],
  ["General Register Extract", "जनरल रजिस्टर उतारा"],
  ["Marksheet", "गुणपत्रक"],
];
export default function Certificates(props) {
  const { t } = useLanguage();
  const [type, setType] = useState(props.initialType || "Bonafide Certificate");
  return <div>
    <nav aria-label={t("Certificate types", "प्रमाणपत्र प्रकार")} style={{display:"flex",gap:8,flexWrap:"wrap",margin:"0 0 14px"}}>
      {CERTIFICATES.map(([en, mr]) => <button key={en} type="button" aria-pressed={type===en}
        className={type===en ? "school-button" : "school-button secondary"}
        onClick={() => setType(en)}>{t(en, mr)}</button>)}
    </nav>
    <SchoolFormats key={type} {...props} initialType={type} />
  </div>;
}
