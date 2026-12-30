# आपोआप WhatsApp संदेश: सेटअप

संदेश Meta च्या अधिकृत WhatsApp Business (Cloud API) मधून जातात. Key फक्त Vercel मध्ये ठेवा. ती GitHub, chat, email किंवा screenshot मध्ये देऊ नका.

## अ. Meta मध्ये (शाळेच्या नावाने)

1. business.facebook.com वर शाळेचे Business खाते तयार करा आणि Business verification पूर्ण करा.
2. developers.facebook.com वर App तयार करा आणि त्यात WhatsApp जोडा.
3. **API Setup** मध्ये आधी Meta चा चाचणी क्रमांक वापरा. "To" मध्ये स्वतःचा क्रमांक जोडा.
4. नंतर शाळेचा क्रमांक जोडा. नवीन SIM वापरणे सोयीचे आहे, कारण सध्या WhatsApp ॲपवर चालू असलेला क्रमांक जोडताना मर्यादा येऊ शकतात.
5. Payment method जोडा.
6. Business settings → System users → नवीन system user → App द्या → **Generate token**.
   परवानग्या: `whatsapp_business_messaging`, `whatsapp_business_management`.
7. **Phone number ID** नोंदवा. हा मोबाइल क्रमांक नसतो, वेगळा ID असतो.
8. WhatsApp Manager → Phone numbers → Profile मध्ये **Display name म्हणून शाळेचे पूर्ण नाव** ठेवा (उदा. स्व. गुरूबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय, नायगांव) आणि profile photo म्हणून शाळेचा logo लावा. त्यामुळे पालकांना message शाळेच्या नावाने दिसेल आणि लगेच ओळखता येईल. Display name Meta कडून मंजूर व्हावे लागते.

## ब. संदेश नमुने (WhatsApp Manager → Message templates)

प्रत्येक नमुना: Category **Utility**, Language **Marathi (mr)**. नावे अगदी अशीच ठेवा.

| नाव | मजकूर |
|---|---|
| `perfectedu_absent` | {{1}} — आदरणीय पालक, आपला पाल्य {{2}}, इयत्ता {{3}}, दिनांक {{4}} रोजी शाळेत अनुपस्थित आहे. कृपया अनुपस्थितीचे कारण शाळेला कळवावे. धन्यवाद. |
| `perfectedu_present` | {{1}} — आदरणीय पालक, आपला पाल्य {{2}}, इयत्ता {{3}}, दिनांक {{4}} रोजी शाळेत उपस्थित आहे. धन्यवाद. |
| `perfectedu_late` | {{1}} — आदरणीय पालक, आपला पाल्य {{2}}, इयत्ता {{3}}, दिनांक {{4}} रोजी शाळेत उशिरा उपस्थित झाला/झाली आहे. धन्यवाद. |
| `perfectedu_notice` | {{1}} — आदरणीय पालक, विद्यार्थी {{2}} यांच्यासाठी शाळेची सूचना: {{3}} अधिक माहितीसाठी शाळेशी संपर्क साधा. |
| `perfectedu_document` | Header: **Document** (नमुना PDF अपलोड करा). मजकूर: {{1}} — आदरणीय पालक, विद्यार्थी {{2}} यांचे शालेय कागदपत्र सोबत जोडले आहे. {{3}} अधिक माहितीसाठी शाळेशी संपर्क साधा. |
| `perfectedu_result` | Header: **Document** (नमुना PDF अपलोड करा). मजकूर: {{1}} — आदरणीय पालक, आपला पाल्य {{2}}, इयत्ता {{3}} यांचे {{4}} परीक्षेचे निकाल पत्रक सोबत जोडले आहे. गुण: {{5}}. निकाल: {{6}}. धन्यवाद. |

Meta नमुना नाकारू शकते किंवा त्याची category बदलू शकते. Category नुसार दर बदलतो.

## क. Vercel मध्ये

www.perfectedu.co.in चा project → Settings → Environment Variables → Production:

| नाव | किंमत |
|---|---|
| `WHATSAPP_TOKEN` | system user token (Sensitive निवडा) |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID (एकच नंबर असेल तर) |
| `WHATSAPP_PHONE_NUMBER_IDS` | जास्तीत जास्त ५ sender नंबरांचे Phone number ID, स्वल्पविरामाने (उदा. `111,222,333`) — एक नंबर बंद झाला तरी इतरांवरून message जातात |
| `WHATSAPP_SCHOOL_IDS` | `gbs-school` |
| `WHATSAPP_ENABLED` | `true` (थांबवण्यासाठी `false`) |

त्यानंतर Deployments → Redeploy.

## ड. चाचणी

1. एका चाचणी विद्यार्थ्याला पालक म्हणून स्वतःचा क्रमांक द्या.
2. पालक → पालकांना संदेश पाठवा. "आपोआप WhatsApp: चालू" दिसले पाहिजे.
3. फक्त त्या वर्गाची उपस्थिती अंतिम सबमिट करा आणि संदेश आला का ते पाहा.

## नियम

- पालकांची WhatsApp संदेशासाठी संमती प्रवेश अर्जावर घ्या आणि नोंद ठेवा.
- "WhatsApp कडे दिले" म्हणजे Meta ने संदेश स्वीकारला. पालकाला पोहोचल्याची नोंद अजून software मध्ये येत नाही.
- संदेश फक्त त्याच दिवसाच्या अंतिम सबमिट केलेल्या उपस्थितीसाठी जातात. एकच संदेश दोनदा जात नाही.

## इ. ५ sender नंबर (वर्गशिक्षकानुसार)

1. Meta WhatsApp Manager मध्ये एकाच WhatsApp Business खात्यात जास्तीत जास्त ५ नंबर जोडा व पडताळणी करा; प्रत्येकाचा Phone number ID नोंदवा.
2. Vercel मध्ये `WHATSAPP_PHONE_NUMBER_IDS` मध्ये ते ID स्वल्पविरामाने टाका आणि Redeploy करा. Token एकच राहतो.
3. PerfectEdu → Settings → "WhatsApp Sender Numbers" मध्ये प्रत्येक नंबरचे नाव (वर्गशिक्षक/वर्ग), नंबर, Phone Number ID आणि नेमलेले वर्ग भरा. येथे key/token कधीही टाकू नका.
4. त्या वर्गाच्या विद्यार्थ्यांना message त्या वर्गशिक्षकाच्या नंबरवरून जाईल; message ची सुरुवात शाळेच्या नावाने, पुढे वर्गशिक्षकाचे नाव असेल. एखादा नंबर restricted झाला तर पुढच्या नंबरवरून एकदा पुन्हा प्रयत्न होतो.
