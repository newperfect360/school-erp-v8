import { createContext, useContext, useEffect } from "react";
import { useStoredState } from "../storage";
import { marathiLabels } from "./messages";
import { setUiLanguage, uiText } from "./marathiUi";

if (typeof window !== "undefined" && !window.__perfectEduDialogs) {
  window.__perfectEduDialogs = true;
  const ask = window.confirm.bind(window), write = window.prompt.bind(window);
  window.confirm = message => ask(uiText(message));
  window.prompt = (message, value) => write(uiText(message), value);
}

const LanguageContext = createContext({ language: "mr", t: (en, mr) => mr || en });

export function LanguageProvider({ children }) {
  const [preference, setPreference] = useStoredState("erp_pro_language", { value: "mr" });
  const language = preference.value === "en" ? "en" : "mr";
  setUiLanguage(language);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage: value => setPreference({ value }), t: (en, mr) => language === "mr" ? mr || marathiLabels[en] || en : en }}>
    {children}
  </LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }

// Presentation adapters only. Reading a translated value never mutates the source.
export function studentDisplayName(student, language) {
  return (language === "mr" ? (student.student_name_mr || student.name_mr || "").replace(/कुसारे/g,"कसारे") : student.student_name_en) || student.name || student.student_name_en || "—";
}

export function academicYear(settings = {}, date = new Date()) {
  const start = date.getMonth() >= 5 ? date.getFullYear() : date.getFullYear() - 1;
  return settings.academicYear || `${start}–${String(start + 1).slice(-2)}`;
}
