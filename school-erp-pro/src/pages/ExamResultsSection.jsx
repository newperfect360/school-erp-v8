import { useState } from "react";
import Results from "./Results";
import HallTickets from "./HallTickets";
import { useLanguage } from "../design/language";

// One section for everything exam-related, as the owner asked:
// परीक्षा व निकाल = hall tickets + marks/results + evaluation register.
export default function ExamResultsSection(props) {
  const { t } = useLanguage();
  const initial = props.view === "halltickets" ? "halltickets" : props.view === "register" ? "register" : "results";
  const [tab, setTab] = useState(initial);
  const tabs = [
    ["results", t("Exams & Results", "परीक्षा व निकाल")],
    ["halltickets", t("Hall Tickets", "हॉल तिकीट")],
    ["register", t("Evaluation Register (8-12)", "मूल्यमापन गुणनोंद वही (८वी–१२वी)")],
  ];
  return <div>
    <nav aria-label={t("Exam and results sections", "परीक्षा व निकाल विभाग")} style={{display:"flex",gap:8,flexWrap:"wrap",margin:"0 0 14px"}}>
      {tabs.map(([key,label]) => <button key={key} type="button" aria-pressed={tab===key}
        className={tab===key ? "school-button" : "school-button secondary"}
        onClick={() => setTab(key)}>{label}</button>)}
    </nav>
    {tab === "halltickets" ? <HallTickets {...props} view={undefined} />
      : tab === "register" ? <Results {...props} view="register" />
      : <Results {...props} view={undefined} />}
  </div>;
}
