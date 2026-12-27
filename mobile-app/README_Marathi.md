# PerfectEdu मोबाईल ॲप

- `android/` – Google Play साठी (Android 7 व पुढे, target Android 16)
- `ios/` – App Store साठी (iPhone, iOS 16 व पुढे)
- `STORE_LISTING.md` – स्टोअरवर भरायची माहिती

दोन्ही ॲप लाइव्ह www.perfectedu.co.in वापरतात, त्यामुळे वेबसाईट सुधारली की ॲपही सुधारते.

## Google Play

1. https://play.google.com/console वर developer खाते उघडा (एकदाच 25 US dollar). शाळा/संस्थेच्या नावाने **Organization** खाते घेतल्यास उत्तम.
2. Android Studio मध्ये `android` फोल्डर उघडा.
3. **Build → Generate Signed App Bundle → Android App Bundle → Create new**. तयार होणारी `.jks` key व पासवर्ड दोन सुरक्षित ठिकाणी ठेवा. ते कोणालाही पाठवू नका.
4. `release` निवडा. `.aab` फाइल तयार होईल.
5. Play Console → **Create app** → माहिती `STORE_LISTING.md` मधून भरा → **Testing → Closed testing** मध्ये `.aab` टाका.
6. **Personal** खाते असेल तर किमान 12 जणांनी सलग 14 दिवस चाचणी करावी लागते. नंतर **Apply for production**.

प्रत्येक नवीन आवृत्तीत `app/build.gradle.kts` मधील `versionCode` एकने वाढवा.

## iPhone (App Store)

यासाठी **Mac संगणक, Xcode 26 किंवा पुढील** आणि Apple Developer खाते (99 US dollar प्रतिवर्ष) आवश्यक आहे.

1. https://developer.apple.com/programs वर खाते घ्या.
2. Mac वर `ios/PerfectEdu.xcodeproj` उघडा.
3. **Signing & Capabilities → Team** मध्ये तुमचे खाते निवडा.
4. iPhone जोडून एकदा चालवून पाहा.
5. **Product → Archive → Distribute App → App Store Connect**.
6. https://appstoreconnect.apple.com वर माहिती भरून **TestFlight** मध्ये तपासा, मग **Submit for Review**.

Apple फक्त वेबसाईट दाखवणारी ॲप नाकारू शकते (नियम 4.2). म्हणून Face ID कुलूप, छपाई, फाइल शेअर व इंटरनेटशिवाय चालणारा demo दिला आहे. तरीही मंजुरी Apple च्या निर्णयावर आहे.

## संगणकाशिवाय तयार करणे (GitHub)

GitHub → **Actions → Mobile app → Run workflow**. काही मिनिटांनी `PerfectEdu-Android` फाइल मिळते. Play Store साठी सही केलेली फाइल हवी असल्यास repository secrets मध्ये key भरावी लागते: `PERFECTEDU_KEYSTORE_BASE64`, `PERFECTEDU_STORE_PASSWORD`, `PERFECTEDU_KEY_ALIAS`, `PERFECTEDU_KEY_PASSWORD`.
