import {marathiMessages} from './marathiMessages.js';
// Marathi for screen text that is written directly in the pages. English is the key.
const text=`
View saved issue|जतन केलेला दाखला पाहा
Attendance Certificate|उपस्थिती प्रमाणपत्र
Admission Application|प्रवेश अर्ज (शाळा नमुना)
Weight (kg)|वजन (कि.ग्रॅ.)
Height (cm)|उंची (सें.मी.)
Previous Year Status|मागील वर्षाची स्थिती
Academic Stream|शाखा
Medium of Instruction|शिक्षणाचे माध्यम
Is Repeater|पुनर्प्रवेशित आहे का
UDISE Entry Status|UDISE नोंदीची स्थिती
Minority Group|अल्पसंख्याक गट
Pincode|पिन कोड
Alternate Mobile Last 4|पर्यायी मोबाईलचे शेवटचे ४ अंक
Aadhaar Validation Status|आधार पडताळणी स्थिती
Parent Mobile Last 4|पालकांच्या मोबाईलचे शेवटचे ४ अंक
APAAR Status|APAAR स्थिती
Contact Email|संपर्क ईमेल
Distance from School|शाळेपासून अंतर
BPL Beneficiary|दारिद्र्यरेषेखालील लाभार्थी
Birth Place|जन्मस्थळ
Birth Taluka|जन्म तालुका
Birth District|जन्म जिल्हा
Birth State|जन्म राज्य
Birth Country|जन्म देश
Mother Tongue|मातृभाषा
Nationality|राष्ट्रीयत्व
Sub-caste|पोटजात
Class at Admission|प्रवेशाच्या वेळची इयत्ता
Profile JSON Import|शाळेची माहिती (JSON) आयात
SMS Sender ID|SMS पाठवणाऱ्याचा ID
.xlsx / .xls / .csv · first worksheet · up to 5 MB / 5,000 rows. Dates: YYYY-MM-DD or DD/MM/YYYY.|.xlsx / .xls / .csv · पहिले पान · 5 MB / 5,000 ओळींपर्यंत. दिनांक: YYYY-MM-DD किंवा DD/MM/YYYY.
+ Add User|+ वापरकर्ता जोडा
1. Student Excel Import|१. विद्यार्थी Excel आयात
1001.jpg → Photo Number 1001 · GR1234.jpg → GR Number GR1234. Exact identifiers only; duplicate filenames across subfolders are blocked. JPG / PNG / WebP, maximum 5 MB each. Photos are resized to 480 pixels for local storage.|1001.jpg → छायाचित्र क्रमांक 1001 · GR1234.jpg → GR क्रमांक GR1234. फाइलचे नाव क्रमांकाशी तंतोतंत जुळले पाहिजे; एकच नाव दोनदा चालत नाही. JPG / PNG / WebP, प्रत्येकी जास्तीत जास्त 5 MB.
3. Preview / bulk ID cards|३. ओळखपत्रांचे पूर्वावलोकन
Aadhaar Reference|आधार संदर्भ
Absence alert rules and audio template|अनुपस्थिती सूचनेचे नियम व ध्वनी संदेश
Absence notification settings|अनुपस्थिती सूचना सेटिंग्ज
Absent|अनुपस्थित
Absent Student Follow-up|अनुपस्थित विद्यार्थी पाठपुरावा
Absent today:|आज अनुपस्थित:
Academic and movement history|शैक्षणिक व प्रवेश-निर्गम इतिहास
ACADEMIC RHYTHM|शैक्षणिक नियोजन
Academic Year|शैक्षणिक वर्ष
academic year|शैक्षणिक वर्ष
Academic year name|शैक्षणिक वर्षाचे नाव
academicYear|शैक्षणिक वर्ष
Achievement Certificate|गौरव प्रमाणपत्र
Action / reason|कृती / कारण
Actions|कृती
Activate year|वर्ष चालू करा
Active|सक्रिय
Add / edit Student Master|विद्यार्थी माहिती जोडा / बदला
Add a lesson above to build the class learning register.|वरील अर्जात आजचा पाठ नोंदवा.
Add a student|विद्यार्थी जोडा
Add a student athlete and their sport to begin.|खेळाडू विद्यार्थी व त्याचा खेळ जोडा.
Add a student or import a reviewed Excel list.|विद्यार्थी जोडा किंवा Excel यादी आयात करा.
Add authorized recipient|अधिकृत व्यक्ती जोडा
Add holiday|सुट्टी जोडा
Add records in the corresponding module or adjust the filters. No sample data is included in exports.|संबंधित विभागात नोंदी जोडा किंवा निवड बदला.
Add timing override|वेगळी वेळ जोडा
Address|पत्ता
Address Marathi|पत्ता (मराठी)
admin|प्रशासक
Admission|प्रवेश
Admission Date|प्रवेश दिनांक
Admission documents|प्रवेश कागदपत्रे
Admission Form|प्रवेश अर्ज
Admission Number|प्रवेश क्रमांक
All / legacy loans|सर्व / जुन्या नोंदी
All classes|सर्व वर्ग
All classes start disabled. Select one class/division for the initial trial. Additional classes can be enabled here later.|सुरुवातीला सर्व वर्ग बंद असतात. आधी एक वर्ग/तुकडी निवडून चाचणी घ्या; इतर वर्ग नंतर सुरू करा.
All statuses, including archived|सर्व स्थिती (संग्रहित धरून)
All students|सर्व विद्यार्थी
All years|सर्व वर्षे
Alternate Contact Name|पर्यायी संपर्क नाव
Alternate Mobile|पर्यायी मोबाईल
Annual Result|वार्षिक निकाल
Approved Leave|मंजूर रजा
Archive|संग्रहात ठेवा
Archive Homework|गृहपाठ संग्रहात ठेवा
Archive year|वर्ष संग्रहात ठेवा
Archived|संग्रहित
As of date|या तारखेपर्यंत
Asset Code|मालमत्ता क्रमांक
Asset Name|मालमत्तेचे नाव
Assigned To|कोणाकडे दिले
At Risk of Dropout|शाळा सोडण्याचा धोका
Athlete / competition record|खेळाडू / स्पर्धा नोंद
Attendance|उपस्थिती
Attendance Percentage Warning|कमी उपस्थिती सूचना
Attendance Register|उपस्थिती नोंदवही
Attendance Summary|उपस्थिती सारांश
attendanceCutoff|उपस्थितीची शेवटची वेळ
Attended|उपस्थित राहिले
Audio|ध्वनी
audio|ध्वनी
Audio / communication history|ध्वनी / संवाद इतिहास
Author|लेखक
Automatic attendance messages are configured in Attendance Automation and prepared only after Final Submit. Calls remain available immediately.|उपस्थितीचे संदेश अंतिम सादर केल्यावरच तयार होतात. फोन मात्र लगेच करता येतो.
Automatic sending (provider not connected)|आपोआप पाठवणे (सेवा जोडलेली नाही)
available|उपलब्ध
available)|उपलब्ध)
Backup before test-data cleanup|चाचणी माहिती काढण्यापूर्वीचा बॅकअप
Blood Group|रक्तगट
Bonafide|बोनाफाईड
Bonafide Certificate|बोनाफाईड प्रमाणपत्र
Book ID / Barcode|पुस्तक क्रमांक / बारकोड
Book Master|पुस्तक यादी
Book title|पुस्तकाचे नाव
Borrowing student|पुस्तक घेणारा विद्यार्थी
Both|दोन्ही
Bring your existing school list|शाळेची सध्याची यादी आणा
Bulk Generate — select students (|एकत्र तयार करा — विद्यार्थी निवडा (
Bus|बस
Call Emergency|आपत्कालीन फोन
Call Initiated|फोन लावला
Call Parent|पालकांना फोन
CAMPUS ASSETS|शालेय मालमत्ता
Cancelled|रद्द
Caste|जात
Category|प्रवर्ग
Certificate Ready|प्रमाणपत्र तयार
Character Certificate|चारित्र्य प्रमाणपत्र
Checked Out|बाहेर गेले
Checkout mode|जाण्याचा प्रकार
Choose a format and student, then preview the auto-filled document.|नमुना व विद्यार्थी निवडा; माहिती भरलेला कागद दिसेल.
Choose fields allowed to update (blank cells never erase data)|कोणती माहिती बदलायची ते निवडा (रिकाम्या रकान्याने माहिती पुसली जात नाही)
Choose student|विद्यार्थी निवडा
Choose student / all results|विद्यार्थी निवडा / सर्व निकाल
Choose template|नमुना निवडा
Circulars|परिपत्रके
Class|वर्ग
Class / Division / Roll|वर्ग / तुकडी / हजेरी क्र.
Class / Division / Year|वर्ग / तुकडी / वर्ष
Class / Division Master|वर्ग व तुकडी यादी
Class Transfer|वर्ग बदल
CLASS_TEACHER|वर्गशिक्षक
className|वर्ग
Clear filters|निवड काढा
Clear selection|निवड काढा
Close year|वर्ष बंद करा
Column mapping|रकाने जुळवा
Common audio notice|सर्वांसाठी ध्वनी सूचना
Communication history|संवाद इतिहास
Communication Queue / Log|संदेश यादी / नोंद
Communications|संवाद
Condition|स्थिती
Configure template columns|नमुन्याचे रकाने निवडा
Confirm actual LC issue and remove selected students from active rolls. Draft generation alone does not change enrollment.|दाखला प्रत्यक्ष दिला असून निवडलेले विद्यार्थी पटावरून कमी करावेत. फक्त मसुदा तयार केल्याने पट बदलत नाही.
Confirm import|आयात निश्चित करा
Consecutive Absence Alert|सलग अनुपस्थिती सूचना
consecutiveDays|सलग दिवस
Contact actions are saved to the active school data source. Opening an app does not confirm delivery or a connected call.|संपर्काची नोंद जतन होते. ॲप उघडले म्हणजे संदेश पोहोचला किंवा फोन लागला असे नाही.
Contact Attempted|संपर्काचा प्रयत्न
Contact for|संपर्क कशासाठी
Contact History|संपर्क इतिहास
Contact Number|संपर्क क्रमांक
Contact sports group parents|खेळाडूंच्या पालकांशी संपर्क
Create a trip|सहल तयार करा
Create a trip and select students to manage consent and boarding.|सहल तयार करून विद्यार्थी निवडा; संमती व उपस्थिती नोंदवता येईल.
Create Academic Year|शैक्षणिक वर्ष तयार करा
Create academic year|शैक्षणिक वर्ष तयार करा
Create an application to track requirements and deadlines. Reminders here are local; automatic messaging is not connected.|अर्ज जोडा; कागदपत्रे व अंतिम तारीख लक्षात ठेवता येईल.
Current|चालू
CURRENT YEAR|चालू वर्ष
Custom statuses (comma separated)|इतर स्थिती (स्वल्पविरामाने)
date|दिनांक
Date|दिनांक
Date / class|दिनांक / वर्ग
Date / user|दिनांक / वापरकर्ता
Date of Birth|जन्मतारीख
Date of leaving|शाळा सोडल्याची तारीख
Date-based view (legacy)|तारखेनुसार (जुन्या नोंदी)
Dated holidays|तारखेच्या सुट्ट्या
Default|नेहमीचे
Default channel|नेहमीचे माध्यम
Default language|नेहमीची भाषा
Delete|काढा
Delete book|पुस्तक काढा
Delete Student|विद्यार्थी काढा
Delete Student is a soft archive. Restore restores the previous status; a previously withdrawn student remains withdrawn until explicitly reactivated. Academic attendance snapshots use June–May unless an enrollment start was recorded. Original dated records remain intact.|विद्यार्थी काढल्यावर तो संग्रहात जातो आणि परत आणता येतो. त्याच्या जुन्या नोंदी तशाच राहतात.
Destination division|नवीन तुकडी
Destination standard (class transfer)|नवीन इयत्ता (वर्ग बदल)
Detained|त्याच वर्गात ठेवले
DEVELOPMENT / TEST MODE. Individual accounts use the shared demo server. Passwords are salted and hashed on that server. OTP delivery requires a provider and is not enabled.|चाचणी आवृत्ती. OTP सेवा सुरू नाही.
Development files are stored on this device.|चाचणी फाइल या उपकरणावर राहतात.
Disable|बंद करा
discussion|चर्चा
Division|तुकडी
division|तुकडी
DOB|जन्मतारीख
document|कागदपत्र
Document Required|कागदपत्र हवे
Download dated cleanup backup with attachments|जोडलेल्या फाइलसह बॅकअप डाउनलोड करा
Download school backup|शाळेचा बॅकअप डाउनलोड करा
Download template|नमुना डाउनलोड करा
Download the template or upload an old school file. You can map its headers without retyping.|नमुना डाउनलोड करा किंवा शाळेची जुनी फाइल निवडा. रकाने पुन्हा टाइप न करता जुळवता येतात.
Draft marks only. Review before submitting.|हा मसुदा आहे. सादर करण्यापूर्वी तपासा.
Draft → Review → Final Submit|मसुदा → तपासणी → अंतिम सादर
DRY RUN ON — LIVE MESSAGING OFF|सराव सुरू — खरे संदेश बंद
Due|बाकी
dueDate|अंतिम तारीख
Duplicate & photo check|दुबार नोंद व छायाचित्र तपासणी
Duplicate name|सारखे नाव
Duplicate template|नमुन्याची प्रत
Early Leave|लवकर गेले
Edit|बदला
Edit / Archive marks|गुण बदला / संग्रहात ठेवा
Edit / Permissions|बदला / परवानग्या
Edit / Void receipt|पावती बदला / रद्द करा
Edit book|पुस्तक बदला
Edit Homework|गृहपाठ बदला
Editable absence message|अनुपस्थिती संदेश (बदलता येतो)
Educational Trip|शैक्षणिक सहल
Educational Trip Form|शैक्षणिक सहल अर्ज
Email|ईमेल
emergency|आपत्कालीन
Emergency|आपत्कालीन
emergency contact|आपत्कालीन संपर्क
Emergency Contact Name|आपत्कालीन संपर्क नाव
Emergency Mobile|आपत्कालीन मोबाईल
Emergency Notice|आपत्कालीन सूचना
Emergency Relation|आपत्कालीन संपर्काचे नाते
Emergency School Closure|आपत्कालीन शाळा बंद
Employee ID|कर्मचारी क्रमांक
Enable live messaging — backend setup required|खरे संदेश सुरू करा — आधी सेवा जोडावी लागेल
Enable local absence alerts|अनुपस्थिती सूचना सुरू करा
Enabled|सुरू
Enabled Classes — trial scope|सुरू असलेले वर्ग
end|शेवट
End date|शेवटची तारीख
English|इंग्रजी
English template|इंग्रजी नमुना
Entry|नोंद
Entry / exit register|येण्या-जाण्याची नोंदवही
Equipment issue / return|साहित्य देणे / परत घेणे
Equipment Master|साहित्य यादी
Event date|कार्यक्रमाची तारीख
Every achievement starts with participation|प्रत्येक यशाची सुरुवात सहभागातून होते
Exam|परीक्षा
exam|परीक्षा
Exam Notice|परीक्षा सूचना
Exam Reminder|परीक्षा आठवण
Examination|परीक्षा
Exams / results|परीक्षा / निकाल
Exit|बाहेर
expectedReturn|परत येण्याची वेळ
Explained|स्पष्ट केले
Export applications|अर्ज डाउनलोड
Export books|पुस्तके डाउनलोड
Export Classwork|वर्गपाठ डाउनलोड
Export CSV|CSV डाउनलोड
Export equipment history|साहित्य इतिहास डाउनलोड
Export Excel|Excel डाउनलोड
Export fee ledger|शुल्क नोंदी डाउनलोड
Export GR Excel|GR Excel डाउनलोड
Export history|इतिहास डाउनलोड
Export history CSV|इतिहास CSV डाउनलोड
Export homework|गृहपाठ डाउनलोड
Export interactions|नोंदी डाउनलोड
Export loans CSV|पुस्तक देवघेव CSV
Export movement CSV|प्रवेश-निर्गम CSV
Export movement Excel|प्रवेश-निर्गम Excel
Export parent list|पालक यादी डाउनलोड
Export Results CSV|निकाल CSV
Export Results Excel|निकाल Excel
Export selected parent list|निवडलेली पालक यादी डाउनलोड
Export sports students|खेळाडू यादी डाउनलोड
Export year history CSV|वर्ष इतिहास CSV
Export year history Excel|वर्ष इतिहास Excel
Export year records|वर्षाच्या नोंदी डाउनलोड
Fail|अनुत्तीर्ण
Pass|उत्तीर्ण
Family Reason|कौटुंबिक कारण
Family reason|कौटुंबिक कारण
Father|वडील
father|वडील
Father Mobile|वडिलांचा मोबाईल
Father Name|वडिलांचे नाव
Father Name Marathi|वडिलांचे नाव (मराठी)
Father WhatsApp|वडिलांचा WhatsApp
Fee Due|शुल्क बाकी
Fee Paid|शुल्क भरले
Fee Receipt|शुल्क पावती
Fee Received|शुल्क मिळाले
Fee Reminder|शुल्क आठवण
Fees|शुल्क
Files are saved in this browser. Download important documents separately; JSON backups do not contain file bytes.|फाइल या ब्राउझरमध्ये राहतात. महत्त्वाची कागदपत्रे वेगळी डाउनलोड करून ठेवा.
Find participating students|सहभागी विद्यार्थी शोधा
Find student|विद्यार्थी शोधा
Find student or GR|विद्यार्थी किंवा GR शोधा
Fine estimate per overdue day (₹)|उशिराचा दंड, प्रतिदिन (₹)
Fine is an estimate, not a payment record. Legacy name-only loans remain visible in All; they are never guessed into a student account.|दंड हा अंदाज आहे, पावती नाही. फक्त नाव असलेल्या जुन्या नोंदी "सर्व" मध्ये दिसतात.
First 100 rows shown. Downloads and print include all filtered rows.|पहिल्या १०० नोंदी दिसत आहेत. डाउनलोड व छपाईत सर्व नोंदी येतात.
First Name|नाव
Follow-up Required|पाठपुरावा आवश्यक
Follow-up status|पाठपुराव्याची स्थिती
Follow-up Status|पाठपुराव्याची स्थिती
followup|पाठपुरावा
for selected (|निवडलेल्यांसाठी (
Friday|शुक्रवार
Gender|लिंग
Male|मुलगा
Female|मुलगी
General Notice|सर्वसाधारण सूचना
General Register Extract|जनरल रजिस्टर उतारा
Generate|तयार करा
GR / Admission|GR / प्रवेश
GR extract format|GR उतारा नमुना
GR Number|GR क्रमांक
Grade|श्रेणी
grade|श्रेणी
grNo|GR क्रमांक
Guardian Mobile|पालकाचा मोबाईल
Half Day|अर्धा दिवस
Headmaster permission|मुख्याध्यापक परवानगी
Health Notes|आरोग्य नोंद
Help a student take the next step|विद्यार्थ्याला पुढे जाण्यास मदत करा
Hindi / Urdu|हिंदी / उर्दू
Holiday|सुट्टी
Holiday date|सुट्टीची तारीख
Homework|गृहपाठ
homework|गृहपाठ
Homework Assigned|गृहपाठ दिला
Homework Pending|गृहपाठ बाकी
Homework Sheet|गृहपाठ पत्रक
Homework sheet format|गृहपाठ पत्रक नमुना
I confirm this individual student's checkout was observed.|हा विद्यार्थी शाळेतून गेल्याचे मी स्वतः पाहिले आहे.
Import academic year|आयातीचे शैक्षणिक वर्ष
Import class|आयातीचा वर्ग
Import division|आयातीची तुकडी
Import new students + review duplicates|नवीन विद्यार्थी आणा + दुबार तपासा
Important Notice|महत्त्वाची सूचना
Inactive|निष्क्रिय
Institution Name English|संस्थेचे नाव (इंग्रजी)
Internal|अंतर्गत
inTime|येण्याची वेळ
Issue history ·|देवघेव इतिहास ·
Issue quantity|दिलेले नग
Joining Date|रुजू दिनांक
JSON backups contain React school records, not IndexedDB attachments or legacy root-app data. Download important attachment/audio files separately. Provider credentials are excluded.|या बॅकअपमध्ये शाळेच्या नोंदी असतात; जोडलेल्या फाइल व ध्वनी नसतात. त्या वेगळ्या डाउनलोड करा.
Keep current roll|सध्याचा हजेरी क्रमांक ठेवा
Last Name|आडनाव
Late|उशीर
lateCutoff|उशिराची मर्यादा
lateTime|उशिराची वेळ
LC / TC number|दाखला क्रमांक
LC issue date|दाखला दिनांक
Leave|रजा
leaveType|रजेचा प्रकार
Leaving|शाळा सोडणे
Leaving Certificate|शाळा सोडल्याचा दाखला
Leaving remarks|दाखल्यावरील शेरा
Letters|पत्रे
Library|ग्रंथालय
Library Book Due|पुस्तक परत करण्याची तारीख
Library Book Issue|पुस्तक दिले
Library Book Return|पुस्तक परत
Library Due|ग्रंथालय बाकी
Library Issue|पुस्तक दिले
Library Return|पुस्तक परत
Lifecycle action|कृती
Local audit history|बदलांचा इतिहास
Location|ठिकाण
Long Absent|दीर्घ अनुपस्थित
Long Absent Students|दीर्घ अनुपस्थित विद्यार्थी
lowAttendancePercent|कमी उपस्थिती टक्के
Management notification recipients|व्यवस्थापनातील सूचना घेणारे
Marathi|मराठी
Marathi Name|मराठी नाव
Marathi template|मराठी नमुना
Marks|गुण
Marks Excel Import|गुण Excel आयात
Marksheet|गुणपत्रिका
Master academic year|शैक्षणिक वर्ष
Master class|वर्ग
Master division|तुकडी
Match filename to|फाइलचे नाव कशाशी जुळवायचे
Mathematics|गणित
maxMarks|एकूण गुण
maxRetries|पुन्हा प्रयत्नांची मर्यादा
Medical Leave|वैद्यकीय रजा
medical note|वैद्यकीय नोंद
Medical Reason|वैद्यकीय कारण
Medical reason|वैद्यकीय कारण
Message (English / Marathi)|संदेश
Message language|संदेशाची भाषा
Message template|संदेश नमुना
Messages below are previews only.|खालील संदेश फक्त पूर्वावलोकन आहेत.
Microphone is used only after you tap Record.|रेकॉर्ड दाबल्यावरच मायक्रोफोन सुरू होतो.
Middle Name|मधले नाव
Minimum consecutive days|किमान सलग दिवस
minimumMarkedDays|किमान नोंदवलेले दिवस
Missing or untagged results are not inferred as a pass.|निकाल नसलेल्या विद्यार्थ्याला उत्तीर्ण धरले जात नाही.
Mobile|मोबाईल
mobile|मोबाईल
Module|विभाग
Monday|सोमवार
Monday–Friday|सोमवार–शुक्रवार
Mother|आई
mother|आई
Mother Mobile|आईचा मोबाईल
Mother Name|आईचे नाव
Mother Name Marathi|आईचे नाव (मराठी)
Mother WhatsApp|आईचा WhatsApp
Movement|प्रवेश-निर्गम
Name|नाव
NEEDS MY FORMAT — editable draft layout|बदलता येणारा मसुदा नमुना
New status|नवीन स्थिती
Next|पुढे
Next academic year|पुढील शैक्षणिक वर्ष
No absent students for|अनुपस्थित विद्यार्थी नाहीत:
No Answer|उत्तर नाही
No audit events yet.|अजून बदलांची नोंद नाही.
No classwork recorded yet|अजून वर्गपाठ नोंदवलेला नाही
No communication actions recorded.|अजून संवादाची नोंद नाही.
No confirmed student checkouts recorded.|विद्यार्थी गेल्याची नोंद नाही.
No documents have been generated yet.|अजून कागदपत्र तयार केलेले नाही.
No equipment has been issued yet.|अजून साहित्य दिलेले नाही.
No imports yet. Confirmed imports will appear here.|अजून आयात केलेली नाही.
No interactions recorded yet.|अजून नोंद नाही.
No lending history for this selection.|या निवडीसाठी देवघेव नाही.
No matching records yet|जुळणारी नोंद नाही
No matching recorded absence streaks.|जुळणारी सलग अनुपस्थिती नाही.
No Response|प्रतिसाद नाही
No show|आले नाहीत
No students added yet|अजून विद्यार्थी जोडलेले नाहीत
No students match your search|या शोधाला जुळणारा विद्यार्थी नाही
Not Contacted|संपर्क केला नाही
Not created|तयार नाही
Not initiated|सुरू नाही
Not Marked|नोंद नाही
Not recorded|नोंद नाही
Notice|सूचना
Notices|सूचना
Notification language|सूचनेची भाषा
Notifications can be prepared automatically; sending requires the parent messaging app. Only an authenticated server provider can enable unattended sending.|सूचना आपोआप तयार होतात; पाठवण्यासाठी WhatsApp/SMS उघडावे लागते. पूर्ण आपोआप पाठवण्यासाठी सेवा जोडावी लागेल.
obtainedMarks|मिळालेले गुण
Official Duty|शासकीय कर्तव्य
Official Marathi names are used until approved English names are entered. Institution, school and address are shared by all pages and documents.|इंग्रजी नाव भरेपर्यंत मराठी नाव वापरले जाते. ही माहिती सर्व पानांवर व कागदपत्रांवर दिसते.
Old → new|जुने → नवीन
On Leave|रजेवर
Only saved attendance is counted. A date with attendance for other students but no mark for this student breaks the streak. Dates with no register are skipped, so holidays are not invented as absences. Year totals use the student's June–May academic year; missing academic years use the calendar year.|फक्त जतन केलेली उपस्थिती मोजली जाते. नोंदवही नसलेले दिवस व सुट्ट्या अनुपस्थिती म्हणून धरल्या जात नाहीत.
Opening a composer/dialer does not prove sending, delivery, call connection or duration. Bulk communication uses a reviewed recipient queue; automatic dispatch needs a provider API.|संदेश किंवा फोन उघडला म्हणजे तो पोहोचला असे नाही. अनेकांना पाठवताना यादी तपासून एक-एक संदेश उघडतो.
Or select photo files|किंवा छायाचित्र फाइल निवडा
Other|इतर
Out of Station|बाहेरगावी
outcome|परिणाम
outTime|जाण्याची वेळ
Override date|बदलाची तारीख
paid|भरले
Paid ₹|भरले ₹
Parent|पालक
parent|पालक
Parent / Guardian|पालक
Parent / Guardian Name|पालकाचे नाव
Parent Consent|पालक संमती
Parent contact|पालक संपर्क
Parent Contact List|पालक संपर्क यादी
Parent Contacted|पालकांशी संपर्क झाला
Parent contacted|पालकांशी संपर्क झाला
Parent Meeting|पालक सभा
Parent Meeting Form|पालक सभा अर्ज
Parent Mobile|पालकाचा मोबाईल
Parent notification|पालक सूचना
Parent number:|पालकाचा क्रमांक:
Parent Pickup|पालक घेऊन गेले
Parent requested|पालकांची विनंती
Parent Response|पालकांचा प्रतिसाद
Parent Visit|पालक भेट
Passed Out|शिक्षण पूर्ण
PDF uses the browser’s Print → Save as PDF. Scanning the QR opens the public PerfectEdu verify page (www.perfectedu.co.in/verify) with the details as printed; it never contains Aadhaar, mobile or date of birth.|PDF साठी छपाई → Save as PDF वापरा. QR स्कॅन केल्यावर PerfectEdu पडताळणी पान (www.perfectedu.co.in/verify) उघडते व छापील तपशील दिसतो; त्यात आधार, मोबाईल किंवा जन्मतारीख नसते.
Pending|प्रलंबित
PEOPLE OPERATIONS|कर्मचारी
percentage|टक्के
Percentage of recorded days|नोंदवलेल्या दिवसांचे टक्के
Permanent Delete — server authorization required|कायमचे काढणे — बंद
Permanent deletion — locked|कायमचे काढणे — बंद
Permission Leave|परवानगीने गेले
Permission status|परवानगी स्थिती
Permission student|परवानगी हवी असलेला विद्यार्थी
permissionBy|परवानगी देणारे
Photo File Name|छायाचित्र फाइलचे नाव
Photo folder|छायाचित्र फोल्डर
Photo Number|छायाचित्र क्रमांक
Placeholders: [Student Name], [Standard/Division], [Date]|आपोआप भरणारे शब्द: [Student Name], [Standard/Division], [Date]
Practical|प्रात्यक्षिक
Prepare|तयार करा
Prepare absence alerts|अनुपस्थिती सूचना तयार करा
Prepare due previews now|आजच्या सूचना तयार करा
Prepare fee reminder|शुल्क आठवण तयार करा
Prepare parent alert|पालकांसाठी सूचना तयार करा
Prepare parent announcement|पालकांसाठी घोषणा तयार करा
Prepare parent notification|पालकांसाठी सूचना तयार करा
Prepare payment message|पावतीचा संदेश तयार करा
Prepare staff alert (5+: teacher; 7+: headmaster/admin)|कर्मचाऱ्यांसाठी सूचना (५+ दिवस: शिक्षक; ७+: मुख्याध्यापक)
Prepared alerts (|तयार सूचना (
Present|उपस्थित
Present / Duty Days|उपस्थित / कर्तव्य दिवस
Preview / Test Send (dry run only)|पूर्वावलोकन / सराव
Preview backup restore|बॅकअपचे पूर्वावलोकन
Preview lifecycle changes|बदलांचे पूर्वावलोकन
Preview Marathi + English|मराठी + इंग्रजी पूर्वावलोकन
Preview photo matches|जुळलेली छायाचित्रे पाहा
Preview year-end promotion|वार्षिक पदोन्नतीचे पूर्वावलोकन
Previous|मागे
Previous admission register (|आधीची प्रवेश नोंदवही (
Previous automation configuration (retained)|आधीच्या सेटिंग्ज (जतन)
Previous fee register — retained without guessed student links|आधीची शुल्क नोंदवही (जतन)
Previous manual communication notes|आधीच्या संवाद नोंदी
Previous meeting notes (retained)|आधीच्या सभा नोंदी (जतन)
Previous scholarship scheme notes (|आधीच्या शिष्यवृत्ती नोंदी (
Previous School|पूर्वीची शाळा
Primary parent contact|मुख्य पालक संपर्क
Print / PDF|छपाई / PDF
Print GR report|GR अहवाल छापा
Progress Card|प्रगती पत्रक
Promote|पुढील वर्गात पाठवा
Promoted|पुढील वर्गात गेले
Provider status: NEEDS API / CREDENTIALS. Device fallback is available according to enabled channels. Review each recipient; automatic sending is inactive.|आपोआप पाठवण्याची सेवा जोडलेली नाही. फोनमधील WhatsApp / SMS / फोन वापरता येतात.
Provider tokens must be configured in secure server environment variables. New secrets are not accepted in this browser form. Existing configuration has not been deleted.|सेवेच्या गुप्त key या पानावर भरू नका; त्या सर्व्हरवर सुरक्षितपणे ठेवाव्या लागतात.
Publish result & prepare notification|निकाल प्रकाशित करा व सूचना तयार करा
purpose|उद्देश
Queued previews are never labelled Sent or Delivered. Scheduling runs only while this app is open.|यादीतील संदेश "पाठवले" असे दाखवले जात नाहीत. वेळेनुसार काम फक्त ॲप उघडे असताना चालते.
Quick actions|झटपट कृती
reason|कारण
Reason|कारण
Reason (required)|कारण (आवश्यक)
Reason Confirmed|कारण कळले
receipt|पावती
Receipt history|पावती इतिहास
Record Audio|आवाज रेकॉर्ड करा
Record movement|प्रवेश-निर्गम नोंदवा
Recorded Days|नोंदवलेले दिवस
records. Attendance percentages use recorded days; holidays and unmarked days are not counted. Legacy records without a student ID/GR are excluded when filtering by class.|नोंदी. टक्केवारी नोंदवलेल्या दिवसांवरच मोजली जाते; सुट्ट्या धरल्या जात नाहीत.
Refresh queue|यादी ताजी करा
Refresh students|विद्यार्थी यादी ताजी करा
Religion|धर्म
remark|शेरा
remarks|शेरा
Repeat|त्याच वर्गात ठेवा
Repeated|त्याच वर्गात
Request type|विनंतीचा प्रकार
Rescheduled|तारीख बदलली
Reset Password|पासवर्ड बदला
Restore|परत आणा
Result|निकाल
Result Pending|निकाल बाकी
Result Published|निकाल प्रकाशित
Result records (|निकाल नोंदी (
Results|निकाल
Return due|परतीची तारीख
Returned to School|शाळेत परत आले
Reusable template|तयार नमुना
Review academic year|शैक्षणिक वर्ष पाहा
Review and process|तपासा व पुढे जा
Review attendance|उपस्थिती पाहा
Review permission|परवानगी तपासा
Review results|निकाल तपासा
Review staff attendance|कर्मचारी उपस्थिती तपासा
Role|भूमिका
Roll|हजेरी क्र.
Roll Number|हजेरी क्रमांक
Roll number (class transfer)|हजेरी क्रमांक (वर्ग बदल)
Run this separately in the browser containing your localhost records and your Vercel records. Close other school tabs first. This archive includes local React records, settings, templates, embedded photos and stored attachment files. It excludes authentication credentials, cloud data, Android data and legacy app storage.|या बॅकअपमध्ये या ब्राउझरमधील नोंदी, सेटिंग्ज, नमुने व फाइल येतात. पासवर्ड व cloud मधील माहिती येत नाही.
SAFE ARRIVAL|सुरक्षित घरी
Saturday|शनिवार
Saturday School Closed|शनिवारी शाळा बंद
Save absence alert rules|सूचनेचे नियम जतन करा
Save Automation Settings|सेटिंग्ज जतन करा
Save class / division|वर्ग / तुकडी जतन करा
Save Classwork|वर्गपाठ जतन करा
Save Confirmed Checkout|विद्यार्थी गेल्याची नोंद करा
Save Fee Record|शुल्क नोंद जतन करा
Save Homework|गृहपाठ जतन करा
Save Interaction|नोंद जतन करा
Save Settings|सेटिंग्ज जतन करा
Save Teacher|शिक्षक जतन करा
Saved event / due schedule|जतन केलेले कार्यक्रम / वेळापत्रक
Saved year|जतन केलेले वर्ष
Saved years stay attached to records. Older dated records use a labelled date-based view; undated legacy records are not guessed into a year. Active operational pages retain their existing date filters; this screen is the cross-module year review.|प्रत्येक नोंद तिच्या शैक्षणिक वर्षाशी जोडलेली राहते. येथे वर्षानुसार सर्व विभागांच्या नोंदी पाहता येतात.
Scheduled|नियोजित
Scholarship|शिष्यवृत्ती
Scholarship Deadline|शिष्यवृत्ती अंतिम तारीख
Scholarship Details|शिष्यवृत्ती तपशील
Scholarship Form|शिष्यवृत्ती अर्ज
Scholarship form|शिष्यवृत्ती अर्ज
Scholarship Students|शिष्यवृत्ती विद्यार्थी
School|शाळा
School Address English|शाळेचा पत्ता (इंग्रजी)
School Closed|शाळा बंद
SCHOOL COMMUNICATION|शालेय संवाद
School Completed|शालेय शिक्षण पूर्ण
School Dismissal|शाळा सुटली
School Left|शाळा सोडली
School Name English|शाळेचे नाव (इंग्रजी)
SCHOOL WORKSPACE|शालेय कामकाज
Science|विज्ञान
Search all student records|सर्व विद्यार्थी शोधा
Search applications|अर्ज शोधा
Search athlete / sport|खेळाडू / खेळ शोधा
Search book / barcode|पुस्तक / बारकोड शोधा
Search class, subject, teacher or homework|वर्ग, विषय, शिक्षक किंवा गृहपाठ शोधा
Search classes / divisions|वर्ग / तुकडी शोधा
Search classwork|वर्गपाठ शोधा
Search equipment|साहित्य शोधा
Search fees|शुल्क शोधा
Search GR, name, class or DOB|GR, नाव, वर्ग किंवा जन्मतारीख शोधा
Search interactions|नोंदी शोधा
Search results|निकाल शोधा
Search teachers|शिक्षक शोधा
Search users|वापरकर्ते शोधा
Select|निवडा
Select / student|निवडा / विद्यार्थी
Select a student above to edit preferences.|वर विद्यार्थी निवडा.
Select all absent|सर्व अनुपस्थित निवडा
Select book|पुस्तक निवडा
Select equipment|साहित्य निवडा
Select student|विद्यार्थी निवडा
Select student / use bulk selection|विद्यार्थी निवडा / अनेक निवडा
Select visible enrolled students|दिसणारे विद्यार्थी निवडा
Select visible parents|दिसणारे पालक निवडा
selected|निवडले
selected student(s)|निवडलेले विद्यार्थी
Selected student’s configured parents|निवडलेल्या विद्यार्थ्याचे पालक
Self Departure|स्वतः गेले
Send common audio notice|सर्वांना ध्वनी सूचना
Send SMS to selected|निवडलेल्यांना SMS
Send WhatsApp to selected|निवडलेल्यांना WhatsApp
Set Initial Academic Year|पहिले शैक्षणिक वर्ष ठरवा
Set Status|स्थिती ठरवा
Shelf / Rack|कपाट / रॅक
Show voided receipts|रद्द पावत्या दाखवा
Sick Leave|आजारी रजा
SMS Emergency|आपत्कालीन SMS
SMS Sent|SMS पाठवला
Social Science|सामाजिक शास्त्रे
Source academic year|सध्याचे शैक्षणिक वर्ष
Source class|सध्याचा वर्ग
Special / exam timing overrides|विशेष / परीक्षा वेळा
Speech preview uses the device's installed voice; Marathi voice availability varies. It does not produce a shareable audio file. Use Record Audio or upload for sending. Server text-to-speech and automatic parent/staff delivery require approved services.|आवाजाचे पूर्वावलोकन फोनमधील आवाज वापरते. पाठवण्यासाठी आवाज रेकॉर्ड करा किंवा फाइल निवडा.
Sports|क्रीडा
Sports Certificate|क्रीडा प्रमाणपत्र
Sports certificate|क्रीडा प्रमाणपत्र
Sports Competition|क्रीडा स्पर्धा
Sports Details|क्रीडा तपशील
Sports Notice|क्रीडा सूचना
Sports Practice|क्रीडा सराव
Sports Students|खेळाडू विद्यार्थी
Sports/Competition|क्रीडा / स्पर्धा
Staff Absent|कर्मचारी अनुपस्थित
Staff attendance date|कर्मचारी उपस्थिती दिनांक
Staff Daily Summary|कर्मचारी दैनिक सारांश
Staff daily summary time|दैनिक सारांशाची वेळ
Staff Late|कर्मचारी उशिरा
Standard|इयत्ता
start|सुरुवात
Start date|सुरुवातीची तारीख
Status|स्थिती
Status filter|स्थितीनुसार
Stop & save audio|थांबवा व जतन करा
Stop speech|आवाज थांबवा
Student|विद्यार्थी
Student / GR|विद्यार्थी / GR
Student / ID|विद्यार्थी / क्रमांक
Student / parent|विद्यार्थी / पालक
Student Achievement|विद्यार्थ्याचे यश
Student Birthday|विद्यार्थ्याचा वाढदिवस
Student Category|विद्यार्थी प्रवर्ग
Student Checkout|विद्यार्थी निर्गमन
Student enrollment|विद्यार्थी नोंदणी
Student filter|विद्यार्थी निवड
Student for preview|पूर्वावलोकनासाठी विद्यार्थी
Student Full Name|विद्यार्थ्याचे पूर्ण नाव
Student ID|विद्यार्थी क्रमांक
Student ID Card|विद्यार्थी ओळखपत्र
Student Lifecycle|विद्यार्थी शैक्षणिक प्रवास
Student Name English|विद्यार्थ्याचे नाव (इंग्रजी)
Student Name Marathi|विद्यार्थ्याचे नाव (मराठी)
Student name, GR or class|नाव, GR किंवा वर्ग
Student notification preferences|विद्यार्थ्याच्या सूचना सेटिंग्ज
Student Permission / Early Leave Register|परवानगी / लवकर जाण्याची नोंदवही
Student Status|विद्यार्थ्याची स्थिती
Student-wise issue / return history|विद्यार्थीनिहाय देवघेव इतिहास
studentId|विद्यार्थी क्रमांक
studentName|विद्यार्थ्याचे नाव
Students|विद्यार्थी
students needing review|विद्यार्थ्यांकडे लक्ष हवे
Study Certificate|शिक्षण प्रमाणपत्र
study period|शिक्षणाचा कालावधी
subject|विषय
Subject|विषय
Subject / teacher|विषय / शिक्षक
Suggest Marathi names (review required)|मराठी नावे सुचवा (तपासणे आवश्यक)
Sunday|रविवार
SUPER_ADMIN|मुख्य प्रशासक
Surname English|आडनाव (इंग्रजी)
Suspended|निलंबित
TC/LC Issued|दाखला दिला
teacher|शिक्षक
Teacher|शिक्षक
Teacher Absent|शिक्षक अनुपस्थित
Teacher Attendance|शिक्षक उपस्थिती
TEACHER DIRECTORY|शिक्षक यादी
Teacher Late|शिक्षक उशिरा
Teacher permission|शिक्षकांची परवानगी
Template name|नमुन्याचे नाव
Test Send — dry run|सराव
Test WhatsApp|WhatsApp तपासा
Text-to-speech preview|आवाजात ऐका
The next journey starts here|पुढील सहल येथून सुरू करा
Theory|लेखी
This development preview uses local records. Background delivery is not enabled.|ही चाचणी आवृत्ती आहे. संदेश आपोआप जात नाहीत.
This is a recovery archive for cleanup review, separate from the record-merge backup below. The existing merge restore does not restore this archive. No reset is enabled: verified Admin authentication and the shared backend are not connected.|हा वेगळा सुरक्षित बॅकअप आहे. खालील "परत आणा" याने तो परत येत नाही.
This is browser-local activity history, not an immutable server audit.|हा या ब्राउझरमधील बदलांचा इतिहास आहे.
Threshold days|किती दिवसांनंतर
Thursday|गुरुवार
Finalized attendance corrections|अंतिम उपस्थितीत दुरुस्ती
Management corrections retain the original mark, user, time and reason. No message is sent automatically.|दुरुस्ती केल्यावर आधीची नोंद, वापरकर्ता, वेळ व कारण जतन राहते. संदेश आपोआप जात नाही.
Correct finalized attendance|अंतिम उपस्थिती दुरुस्त करा
Save attendance correction|दुरुस्ती जतन करा
Cancel correction|रद्द करा
Correction student|विद्यार्थी
Corrected attendance status|दुरुस्त उपस्थिती
Attendance correction reason|दुरुस्तीचे कारण
Ticks save drafts only. Final Submit commits the entire selected class/division and prepares configured dry-run messages once. Live sending is OFF.|खुणा केल्यावर फक्त मसुदा जतन होतो. "अंतिम सादर" केल्यावर संपूर्ण वर्गाची उपस्थिती नोंदवली जाते.
time|वेळ
total|एकूण
Total Copies|एकूण प्रती
Transfer|बदली
Transfer destination|कोणत्या शाळेत
Transferred|बदलीने गेले
Trigger:|केव्हा:
Trip|सहल
Trip Departure|सहल निघाली
Trip Return|सहल परतली
Trip Student List|सहल विद्यार्थी यादी
Trip Students|सहलीचे विद्यार्थी
Trip Update|सहल माहिती
Tuesday|मंगळवार
type|प्रकार
Unassigned legacy record|वर्ष नसलेली जुनी नोंद
Unit Test 1|घटक चाचणी १
Unmarked|नोंद नाही
Update Existing Students from Excel|Excel वरून सध्याच्या विद्यार्थ्यांची माहिती बदला
Upload & preview|फाइल निवडा व पाहा
Upload recorded template|रेकॉर्ड केलेली फाइल निवडा
Use common action|खालील कृती वापरा
Username / Email|वापरकर्ता नाव / ईमेल
Users & Permissions|वापरकर्ते व परवानग्या
Validate & Marathi review|तपासणी व मराठी नावे
View server audit history|बदलांचा इतिहास पाहा
View year records|वर्षाच्या नोंदी पाहा
Warning: permanent deletion can destroy linked academic and financial history. Verified server Super Admin authorization, a server audit log and final confirmation are required. Role preview cannot authorize deletion.|सावधान: कायमचे काढल्यास शैक्षणिक व आर्थिक इतिहास नष्ट होऊ शकतो. म्हणून ही सोय बंद ठेवली आहे.
Website|वेबसाईट
Wednesday|बुधवार
Weekly holidays|साप्ताहिक सुट्ट्या
WhatsApp Mobile|WhatsApp क्रमांक
WhatsApp Number|WhatsApp क्रमांक
WhatsApp Sent|WhatsApp पाठवला
Written Application Leave|लेखी अर्जाने रजा
Written application received|लेखी अर्ज मिळाला
Written application submitted|लेखी अर्ज दिला
Year / Class / Roll|वर्ष / वर्ग / हजेरी क्र.
YEAR AT A GLANCE|वर्षाचा आढावा
Year source|वर्षाचा आधार
Year-end decision / roll override|वार्षिक निर्णय / हजेरी क्रमांक
Yes|होय
No|नाही
No / unmarked|नाही / नोंद नाही
Your next school document starts here|शाळेचे कागदपत्र येथून तयार करा
· Consecutive:|· सलग:
· Due ₹|· बाकी ₹
· Last present:|· शेवटचे उपस्थित:
· Last updated:|· शेवटचा बदल:
· Month:|· महिना:
· Receipt|· पावती
· Recipients:|· पाठवायचे:
· snapshots supplement original attendance, marks, fees, certificates and communication records.|· मूळ नोंदी तशाच राहतात.
· Year:|· वर्ष:
← Student Master|← विद्यार्थी यादी
ATTENDANCE FOLLOW-UP|उपस्थिती पाठपुरावा
Recorded school-day absence streaks, parent contact and staff follow-up in one place.|सलग अनुपस्थिती, पालक संपर्क व पाठपुरावा एकाच ठिकाणी.
A STRONGER SCHOOL–HOME CONNECTION|शाळा व घर यांचा संवाद
Parent communication|पालक संवाद
Contacts come from Student Master. Calls stay individual; messages open the device composer.|संपर्क क्रमांक विद्यार्थी माहितीतून येतात. संदेश तुमच्या फोनमधील ॲपमध्ये उघडतो.
Student / parent contact|विद्यार्थी / पालक संपर्क
Date / channel / actor|दिनांक / माध्यम / कोणी
Remark / parent response|शेरा / पालकांचा प्रतिसाद
Share audio notice|ध्वनी सूचना पाठवा
Open parent composer|संदेश उघडा
Close queue|यादी बंद करा
Platform Administration|प्लॅटफॉर्म प्रशासन
School Login|शाळा प्रवेश
Super Admin Login|मुख्य प्रशासक प्रवेश
Platform access is separately authorized. A school administrator account alone cannot enter this panel.|हे पान सर्व शाळांच्या व्यवस्थापनासाठी आहे. तुमच्या शाळेच्या कामासाठी वरील "शाळा प्रवेश" वापरा.
Email / User ID|ईमेल
Password|पासवर्ड
Platform Login|प्रवेश करा
Forgot Password|पासवर्ड विसरलात?
If eligible, your account will receive a reset email.|हे खाते नोंदलेले असेल तर पासवर्ड बदलण्याचा ईमेल येईल. Spam मध्येही पाहा.
Unable to sign in. Check your account or use password recovery.|प्रवेश झाला नाही. ईमेल व पासवर्ड तपासा किंवा "पासवर्ड विसरलात?" वापरा.
Dashboard|मुख्य पान
Schools|शाळा
Add New School|नवीन शाळा जोडा
School Administrators|शाळा प्रशासक
Users|वापरकर्ते
Subscriptions / Plans|योजना
Platform Reports|अहवाल
Activity Logs|कामकाज नोंद
Platform Settings|सेटिंग्ज
Logout|बाहेर पडा
Signed in:|प्रवेश:
Active Schools|सक्रिय शाळा
Inactive Schools|निष्क्रिय शाळा
Teachers|शिक्षक
Staff|कर्मचारी
Platform Users|वापरकर्ते
Total|एकूण
Recently added schools|नुकत्याच जोडलेल्या शाळा
School Name|शाळेचे नाव (इंग्रजी)
School Name in Marathi|शाळेचे नाव (मराठी)
UDISE Code|UDISE क्रमांक
Unique School Code|शाळेचा वेगळा क्रमांक
Permanent Tenant ID|कायमचा शाळा ID
Management / Institution Name|संस्थेचे नाव
School Type|शाळेचा प्रकार
Board|मंडळ
Medium|माध्यम
Village / City|गाव / शहर
Taluka|तालुका
District|जिल्हा
State|राज्य
PIN Code|पिन कोड
Principal / Headmaster|मुख्याध्यापक
School Mobile|शाळेचा मोबाईल
Alternative Mobile|पर्यायी मोबाईल
School Email|शाळेचा ईमेल
Admin Email|प्रशासक ईमेल
Subscription / Plan|योजना
ACTIVE|सक्रिय
INACTIVE|निष्क्रिय
School Logo|शाळेचा लोगो
Save School|शाळा जतन करा
Cancel|रद्द करा
School saved. Existing school records were preserved.|शाळा जतन झाली. आधीच्या नोंदी तशाच आहेत.
Search school|शाळा शोधा
Export Platform Report|अहवाल डाउनलोड करा
Tenant ID|शाळा ID
Admin|प्रशासक
Students / Staff|विद्यार्थी / कर्मचारी
Created|जोडल्याची तारीख
View admins|प्रशासक पाहा
Existing school|आधीची शाळा
Open School|शाळा उघडा
Edit School|माहिती बदला
Manage Admins|प्रशासक
Deactivate|बंद करा
Activate|सुरू करा
View Statistics|आकडेवारी
Back to Platform Admin|मागे जा
Read-only administrative inspection. First 200 records per collection. School records are never copied between tenants.|येथे नोंदी फक्त पाहता येतात (प्रत्येक विभागाच्या पहिल्या २००).
School records|शाळेच्या नोंदी
No records in this school collection.|या विभागात नोंदी नाहीत.
School administrator|शाळा प्रशासक
name|नाव
email|ईमेल
Save School Admin|प्रशासक जतन करा
Send password setup email|पासवर्ड ठेवण्याचा ईमेल पाठवा
Password setup/reset email requested.|पासवर्डचा ईमेल पाठवण्याची विनंती केली.
Platform users|प्लॅटफॉर्म वापरकर्ते
These roles govern the platform, not school membership. Support can view school directory and aggregate counts only.|या भूमिका प्लॅटफॉर्मसाठी आहेत, शाळेसाठी नाहीत.
Existing account email|सध्याच्या खात्याचा ईमेल
Platform role|भूमिका
Platform access active|प्रवेश सुरू
Save platform access|प्रवेश जतन करा
Edit platform access|प्रवेश बदला
platformName|प्लॅटफॉर्मचे नाव
supportEmail|मदत ईमेल
Platform settings saved.|सेटिंग्ज जतन झाल्या.
School inspection|शाळेच्या नोंदी`;
const pairs=block=>block.trim().split('\n').map(line=>{const at=line.indexOf('|');return [line.slice(0,at),line.slice(at+1)];});
export const marathiUi=new Map(pairs(text+marathiMessages).filter(([en])=>!en.includes('{0}')));
const filled=pairs(marathiMessages).filter(([en])=>en.includes('{0}')).map(([en,mr])=>[new RegExp('^'+en.split(/\{\d\}/).map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('(.+?)')+'$'),[...en.matchAll(/\{(\d)\}/g)].map(m=>m[1]),mr]);
const patterns=[[/^(\d+) attendance entries$/,'$1 उपस्थिती नोंदी'],[/^Showing (\d+) matches\. Narrow the search for more students\.$/,'$1 विद्यार्थी दिसत आहेत. अजून शोधण्यासाठी नाव लिहा.'],[/^Prepare (whatsapp|sms|audio) for selected \((\d+)\)$/,(_,c,n)=>`निवडलेल्यांसाठी ${({whatsapp:'WhatsApp',sms:'SMS',audio:'ध्वनी'})[c]} (${n})`]];
let current='mr';
export const setUiLanguage=language=>{current=language;};
export function uiText(value){
 if(current!=='mr'||typeof value!=='string'||!/[A-Za-z]/.test(value))return value;
 const key=value.trim(),found=marathiUi.get(key);
 if(found!==undefined)return value.replace(key,()=>found);
 for(const [pattern,to] of patterns)if(pattern.test(key))return key.replace(pattern,to);
 for(const [pattern,order,mr] of filled){const m=key.match(pattern);if(m)return mr.replace(/\{(\d)\}/g,(_,n)=>uiText(m[order.indexOf(n)+1]));}
 return value;
}
