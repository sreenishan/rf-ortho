/**
 * DPDP Act 2023 / DPDP Rules 2025 notice shown at registration.
 * Bump the version whenever the text changes; each patient stores the version they agreed to.
 * Legal text to be reviewed by counsel before pilots (see plan: data processor vs fiduciary question).
 */
export const CONSENT_NOTICE_VERSION = "2026-11-v1";

export type ConsentKey = "consentTreatment" | "consentDataProcessing" | "consentWhatsApp" | "consentAbdmSharing";

export const CONSENT_ITEMS: { key: ConsentKey; required: boolean; en: string; hi: string; needsAbha?: boolean }[] = [
  {
    key: "consentTreatment",
    required: true,
    en: "Consultation, examination and treatment at this clinic",
    hi: "इस क्लिनिक में परामर्श, जाँच और इलाज",
  },
  {
    key: "consentDataProcessing",
    required: true,
    en: "Keeping my health records to provide and follow up my care",
    hi: "मेरे इलाज और फ़ॉलो-अप के लिए मेरा स्वास्थ्य रिकॉर्ड रखना",
  },
  {
    key: "consentWhatsApp",
    required: false,
    en: "Prescriptions, reminders and follow-up messages on WhatsApp",
    hi: "व्हाट्सऐप पर पर्चा, रिमाइंडर और फ़ॉलो-अप संदेश",
  },
  {
    key: "consentAbdmSharing",
    required: false,
    needsAbha: true,
    en: "Linking my records to my ABHA so I can share them through ABDM",
    hi: "मेरे रिकॉर्ड को मेरे ABHA से जोड़ना ताकि मैं उन्हें ABDM से साझा कर सकूँ",
  },
];

export const CONSENT_NOTICE = {
  en: {
    title: "How we use your health information",
    points: [
      "We collect your name, age, sex, contact details and the health information you share with us, along with examination findings, X-rays and treatment records.",
      "We use it only to treat you, follow up on your care, and send you prescriptions and reminders you agree to.",
      "Your records are seen only by clinic staff involved in your care. If surgery is advised, the relevant records are shared with the hospital you choose.",
      "Records are shared through ABDM only with your separate consent, given each time from your ABHA app.",
      "Your data is stored securely in India and kept for at least 3 years, as medical rules require.",
      "You can ask to see or correct your data, withdraw optional consents at any time, or raise a concern with the clinic’s grievance officer at the front desk.",
    ],
  },
  hi: {
    title: "हम आपकी स्वास्थ्य जानकारी का उपयोग कैसे करते हैं",
    points: [
      "हम आपका नाम, उम्र, लिंग, संपर्क विवरण और आपके द्वारा दी गई स्वास्थ्य जानकारी, साथ ही जाँच के निष्कर्ष, एक्स-रे और इलाज का रिकॉर्ड रखते हैं।",
      "इसका उपयोग केवल आपके इलाज, फ़ॉलो-अप और आपकी सहमति से पर्चे व रिमाइंडर भेजने के लिए होता है।",
      "आपका रिकॉर्ड केवल आपके इलाज से जुड़े क्लिनिक स्टाफ़ देखते हैं। सर्जरी की सलाह होने पर ज़रूरी रिकॉर्ड आपके चुने हुए अस्पताल को दिए जाते हैं।",
      "ABDM के ज़रिए रिकॉर्ड केवल आपकी अलग सहमति से साझा होते हैं, जो आप हर बार अपने ABHA ऐप से देते हैं।",
      "आपका डेटा भारत में सुरक्षित रखा जाता है और चिकित्सा नियमों के अनुसार कम से कम 3 वर्ष तक रखा जाता है।",
      "आप अपना डेटा देखने या सुधारने, वैकल्पिक सहमतियाँ कभी भी वापस लेने, या फ़्रंट डेस्क पर क्लिनिक के शिकायत अधिकारी से संपर्क करने का अनुरोध कर सकते हैं।",
    ],
  },
} as const;
