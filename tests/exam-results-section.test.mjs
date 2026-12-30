import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
test("exam and results merged in one navigation section",()=>{
 const portal=read("school-erp-pro/src/design/portalNavigation.js");
 assert.match(portal,/en:'Exam & Results',mr:'परीक्षा व निकाल'/);
 assert.doesNotMatch(portal,/en:'Results',mr:'निकाल'/);
 assert.doesNotMatch(portal,/en:'Exam',mr:'परीक्षा',icon/);
 const nav=read("school-erp-pro/src/design/navigation.js");
 assert.match(nav,/\["Results", "Exams & results", "परीक्षा व निकाल"/);
 assert.doesNotMatch(nav,/\["HallTickets"/);
});
test("wrapper keeps hall tickets, results and register",()=>{
 const w=read("school-erp-pro/src/pages/ExamResultsSection.jsx");
 assert.match(w,/HallTickets/); assert.match(w,/view="register"/); assert.match(w,/हॉल तिकीट/);
 assert.match(read("school-erp-pro/src/App.jsx"),/ExamResultsSection/);
});
test("parents page shows father mother guardian contacts",()=>{
 const p=read("school-erp-pro/src/pages/Parents.jsx");
 for(const s of ["पालकांची माहिती","fatherMobile","motherMobile","guardianMobile","मोबाईल नाही","WhatsApp"]) assert.match(p,new RegExp(s));
});
test("certificates centre lists certificate types",()=>{
 const c=read("school-erp-pro/src/pages/Certificates.jsx");
 for(const s of ["बोनाफाईड","शाळा सोडल्याचा दाखला","चारित्र्य प्रमाणपत्र","उपस्थिती प्रमाणपत्र"]) assert.match(c,new RegExp(s));
});
test("exam name dropdown with owner list and custom option",()=>{
 const c=read("school-erp-pro/src/components/ExamNameSelect.jsx");
 for(const n of ["प्रथम सत्र परीक्षा","द्वितीय सत्र परीक्षा","घटक चाचणी प्रथम","घटक चाचणी द्वितीय","सराव परीक्षा","इतर (नाव लिहा)"]) assert.match(c,new RegExp(n.replace(/[()]/g,"\\$&")));
 for(const f of ["HallTickets","Results","EvaluationRegister"]) assert.match(read(`school-erp-pro/src/pages/${f}.jsx`),/ExamNameSelect/);
});
