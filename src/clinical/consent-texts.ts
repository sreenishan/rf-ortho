/**
 * Procedure-specific informed consent, English + Hindi.
 * Plain language for patients. To be reviewed by the clinic and counsel before pilots.
 */
type Lang = { en: string; hi: string };
type LangList = { en: string[]; hi: string[] };

export type ConsentText = {
  about: Lang;
  benefits: LangList;
  risks: LangList;
  alternatives: LangList;
};

export const GENERAL_RISKS: LangList = {
  en: [
    "Infection of the wound or deeper tissues, which may need antibiotics or another operation",
    "Bleeding, which may need a blood transfusion",
    "Blood clots in the leg veins (DVT) that can rarely travel to the lungs (pulmonary embolism)",
    "Risks of anaesthesia, which the anaesthetist will explain separately",
    "Injury to nearby nerves or blood vessels",
    "Wound healing problems or a thick or painful scar",
    "Very rarely, heart attack, stroke or death",
  ],
  hi: [
    "घाव या अंदरूनी हिस्से में संक्रमण, जिसके लिए एंटीबायोटिक या दोबारा ऑपरेशन की ज़रूरत पड़ सकती है",
    "ख़ून बहना, जिसके लिए ख़ून चढ़ाने की ज़रूरत पड़ सकती है",
    "पैर की नसों में ख़ून का थक्का (DVT), जो बहुत कम मामलों में फेफड़ों तक जा सकता है",
    "बेहोशी (एनेस्थीसिया) के जोखिम, जो एनेस्थेटिस्ट अलग से समझाएँगे",
    "आसपास की नसों या ख़ून की नलियों को चोट",
    "घाव भरने में दिक़्क़त या मोटा/दर्दनाक निशान",
    "बहुत ही कम मामलों में दिल का दौरा, लकवा या मृत्यु",
  ],
};

const T: Record<string, ConsentText> = {
  TKR: {
    about: {
      en: "The worn surfaces of the knee joint are removed and replaced with metal and plastic implants to relieve pain and correct deformity.",
      hi: "घुटने के घिसे हुए जोड़ की सतहों को हटाकर धातु और प्लास्टिक के कृत्रिम जोड़ (इम्प्लांट) लगाए जाते हैं, ताकि दर्द कम हो और टेढ़ापन ठीक हो।",
    },
    benefits: {
      en: ["Relief of knee pain", "Straighter leg and better walking", "Better quality of life"],
      hi: ["घुटने के दर्द में राहत", "पैर सीधा होना और चलने में सुधार", "जीवन की गुणवत्ता में सुधार"],
    },
    risks: {
      en: [
        "Knee stiffness needing physiotherapy or, rarely, manipulation under anaesthesia",
        "Some pain or swelling that can last for months",
        "Loosening or wear of the implant over the years, needing revision surgery",
        "Infection of the implant (about 1 in 100), which may need further operations",
        "Numbness of the skin on the outer side of the scar",
      ],
      hi: [
        "घुटने में जकड़न, जिसके लिए फ़िज़ियोथेरेपी या कभी-कभी बेहोशी में घुटना मोड़ने की ज़रूरत",
        "कुछ महीनों तक दर्द या सूजन रह सकती है",
        "सालों बाद इम्प्लांट का ढीला होना या घिसना, जिसके लिए दोबारा ऑपरेशन",
        "इम्प्लांट में संक्रमण (लगभग 100 में 1), जिसके लिए और ऑपरेशन हो सकते हैं",
        "निशान के बाहरी हिस्से की त्वचा का सुन्न होना",
      ],
    },
    alternatives: {
      en: ["Pain medicines, weight loss and physiotherapy", "Knee injections", "Walking aids and knee braces"],
      hi: ["दर्द की दवाइयाँ, वज़न कम करना और फ़िज़ियोथेरेपी", "घुटने में इंजेक्शन", "छड़ी/वॉकर और घुटने का पट्टा"],
    },
  },
  THR: {
    about: {
      en: "The damaged ball and socket of the hip are replaced with artificial implants to relieve pain and restore movement.",
      hi: "कूल्हे के ख़राब बॉल और सॉकेट को कृत्रिम इम्प्लांट से बदला जाता है, ताकि दर्द कम हो और चलना-फिरना ठीक हो।",
    },
    benefits: {
      en: ["Relief of hip pain", "Better walking and sitting", "Better quality of life"],
      hi: ["कूल्हे के दर्द में राहत", "चलने और बैठने में सुधार", "जीवन की गुणवत्ता में सुधार"],
    },
    risks: {
      en: [
        "Dislocation of the new hip, especially in the first weeks",
        "A small difference in leg length",
        "Fracture of the bone around the implant during or after surgery",
        "Loosening or wear of the implant over the years, needing revision surgery",
        "Infection of the implant, which may need further operations",
      ],
      hi: [
        "नए कूल्हे का खिसक जाना, ख़ासकर शुरुआती हफ़्तों में",
        "दोनों पैरों की लंबाई में थोड़ा अंतर",
        "ऑपरेशन के दौरान या बाद में इम्प्लांट के आसपास की हड्डी टूटना",
        "सालों बाद इम्प्लांट का ढीला होना या घिसना, जिसके लिए दोबारा ऑपरेशन",
        "इम्प्लांट में संक्रमण, जिसके लिए और ऑपरेशन हो सकते हैं",
      ],
    },
    alternatives: {
      en: ["Pain medicines and physiotherapy", "Walking aids", "Hip-preserving surgery in selected cases"],
      hi: ["दर्द की दवाइयाँ और फ़िज़ियोथेरेपी", "छड़ी/वॉकर", "कुछ मामलों में कूल्हा बचाने वाली सर्जरी"],
    },
  },
  ACL_RECON: {
    about: {
      en: "The torn anterior cruciate ligament is rebuilt through keyhole surgery using a tendon graft, usually from your own thigh.",
      hi: "फटे हुए ACL लिगामेंट को दूरबीन (आर्थ्रोस्कोपी) से, आम तौर पर आपकी जांघ के टेंडन (ग्राफ्ट) से, दोबारा बनाया जाता है।",
    },
    benefits: {
      en: ["A stable knee that does not give way", "Return to sports and active work", "Lower risk of further meniscus damage"],
      hi: ["घुटने का स्थिर होना, बार-बार न मुड़ना", "खेल और मेहनत वाले काम पर वापसी", "मेनिस्कस को आगे नुक़सान का कम ख़तरा"],
    },
    risks: {
      en: [
        "Stiffness or loss of full straightening of the knee",
        "Graft stretching or re-tear, especially with early return to sport",
        "Pain or numbness at the graft-harvest site",
        "Rehabilitation of 6–9 months is needed for the best result",
      ],
      hi: [
        "घुटने में जकड़न या पूरा सीधा न होना",
        "ग्राफ्ट का ढीला होना या दोबारा फटना, ख़ासकर जल्दी खेल शुरू करने पर",
        "ग्राफ्ट लेने की जगह पर दर्द या सुन्नपन",
        "अच्छे नतीजे के लिए 6–9 महीने की फ़िज़ियोथेरेपी ज़रूरी",
      ],
    },
    alternatives: {
      en: ["Physiotherapy and activity modification", "Knee brace"],
      hi: ["फ़िज़ियोथेरेपी और गतिविधियों में बदलाव", "घुटने का ब्रेस"],
    },
  },
  ARTHROSCOPY: {
    about: {
      en: "A camera and small instruments are passed through tiny cuts to examine the joint and repair or trim damaged tissue.",
      hi: "छोटे चीरों से कैमरा और औज़ार डालकर जोड़ की जाँच की जाती है और ख़राब ऊतक की मरम्मत या सफ़ाई की जाती है।",
    },
    benefits: {
      en: ["Relief of locking, catching or pain", "Small scars and quicker recovery"],
      hi: ["जोड़ के अटकने या दर्द में राहत", "छोटे निशान और जल्दी ठीक होना"],
    },
    risks: {
      en: ["Symptoms may not fully resolve", "Joint swelling or fluid build-up", "The planned repair may not be possible once the joint is seen"],
      hi: ["तकलीफ़ पूरी तरह ठीक न हो", "जोड़ में सूजन या पानी भरना", "जोड़ देखने के बाद तय मरम्मत संभव न हो"],
    },
    alternatives: { en: ["Physiotherapy", "Medicines and injections"], hi: ["फ़िज़ियोथेरेपी", "दवाइयाँ और इंजेक्शन"] },
  },
  ORIF_PLATE: {
    about: {
      en: "The broken bone is put back into position through an incision and held with a metal plate and screws while it heals.",
      hi: "टूटी हड्डी को चीरा लगाकर सही जगह बैठाया जाता है और जुड़ने तक धातु की प्लेट और स्क्रू से पकड़ा जाता है।",
    },
    benefits: {
      en: ["Correct alignment of the fracture", "Earlier movement of the joints", "Better function after healing"],
      hi: ["हड्डी का सही जगह जुड़ना", "जोड़ों को जल्दी हिलाना-डुलाना", "जुड़ने के बाद बेहतर काम-काज"],
    },
    risks: {
      en: [
        "Delayed healing or non-union, which may need further surgery or bone graft",
        "Healing in a slightly wrong position (malunion)",
        "Irritation from the plate; it may need removal later",
        "Stiffness of the nearby joints",
      ],
      hi: [
        "हड्डी देर से जुड़ना या न जुड़ना, जिसके लिए दोबारा ऑपरेशन या बोन ग्राफ्ट",
        "हड्डी का थोड़ा टेढ़ा जुड़ना",
        "प्लेट से तकलीफ़; बाद में निकालनी पड़ सकती है",
        "आसपास के जोड़ों में जकड़न",
      ],
    },
    alternatives: { en: ["Plaster cast or splint", "External fixator"], hi: ["प्लास्टर या स्प्लिंट", "बाहरी फ़िक्सेटर"] },
  },
  ORIF_NAIL: {
    about: {
      en: "A metal rod (nail) is passed inside the broken bone and locked with screws to hold the fracture while it heals.",
      hi: "टूटी हड्डी के अंदर धातु की रॉड (नेल) डालकर स्क्रू से लॉक की जाती है, ताकि जुड़ने तक हड्डी स्थिर रहे।",
    },
    benefits: {
      en: ["Stable fixation with small incisions", "Earlier walking", "Good alignment of the bone"],
      hi: ["छोटे चीरों से मज़बूत फ़िक्सेशन", "जल्दी चलना शुरू", "हड्डी का सही संरेखण"],
    },
    risks: {
      en: [
        "Pain at the entry point (for example knee pain after tibial nailing)",
        "Delayed healing or non-union, which may need further surgery",
        "Rotational or length difference",
        "Locking screws may irritate and need removal",
      ],
      hi: [
        "नेल डालने की जगह पर दर्द (जैसे पिंडली के नेल के बाद घुटने में दर्द)",
        "हड्डी देर से जुड़ना या न जुड़ना, जिसके लिए दोबारा ऑपरेशन",
        "घुमाव या लंबाई में अंतर",
        "लॉकिंग स्क्रू से तकलीफ़, जिन्हें निकालना पड़ सकता है",
      ],
    },
    alternatives: { en: ["Plaster cast", "Plate fixation", "External fixator"], hi: ["प्लास्टर", "प्लेट फ़िक्सेशन", "बाहरी फ़िक्सेटर"] },
  },
  SPINE_FIXATION: {
    about: {
      en: "Screws and rods are placed in the spine to stabilise it, with decompression of the nerves where needed.",
      hi: "रीढ़ में स्क्रू और रॉड लगाकर उसे स्थिर किया जाता है, और ज़रूरत हो तो नसों पर से दबाव हटाया जाता है।",
    },
    benefits: {
      en: ["Relief of leg pain from nerve compression", "A stable spine", "Prevention of further slip or deformity"],
      hi: ["नसों के दबाव से पैर के दर्द में राहत", "रीढ़ का स्थिर होना", "आगे खिसकने या टेढ़ेपन से बचाव"],
    },
    risks: {
      en: [
        "Tear of the covering of the nerves (dural tear) with spinal fluid leak",
        "Nerve injury causing weakness, numbness or, rarely, paralysis or bladder problems",
        "Back pain may not fully resolve",
        "Screw loosening or the bones not fusing, needing further surgery",
        "Wear of the levels next to the fusion over the years",
      ],
      hi: [
        "नसों की झिल्ली फटना (ड्यूरल टियर) और रीढ़ के पानी का रिसाव",
        "नसों को चोट से कमज़ोरी, सुन्नपन, बहुत कम मामलों में लकवा या पेशाब की तकलीफ़",
        "कमर का दर्द पूरी तरह ठीक न होना",
        "स्क्रू ढीले होना या हड्डियों का न जुड़ना, जिसके लिए दोबारा ऑपरेशन",
        "सालों बाद जुड़े हिस्से के ऊपर-नीचे के जोड़ों का घिसना",
      ],
    },
    alternatives: {
      en: ["Medicines and physiotherapy", "Epidural / nerve-root injections", "Decompression without fixation in selected cases"],
      hi: ["दवाइयाँ और फ़िज़ियोथेरेपी", "एपिड्यूरल / नस में इंजेक्शन", "कुछ मामलों में बिना फ़िक्सेशन के डीकंप्रेशन"],
    },
  },
};

export function consentTextFor(procedureCode: string): ConsentText {
  return T[procedureCode] ?? {
    about: { en: "The procedure has been explained to me by the surgeon.", hi: "सर्जन ने मुझे यह प्रक्रिया समझा दी है।" },
    benefits: { en: [], hi: [] },
    risks: { en: [], hi: [] },
    alternatives: { en: [], hi: [] },
  };
}

export const CONSENT_DECLARATION: Lang = {
  en: "I confirm that the nature, purpose, benefits, risks and alternatives of the above operation have been explained to me in a language I understand. I have had the opportunity to ask questions and they have been answered. I understand that no guarantee has been given about the result. I consent to the operation, to any additional procedure the surgeon finds necessary during it in my interest, and to the use of anaesthesia.",
  hi: "मैं पुष्टि करता/करती हूँ कि ऊपर लिखे ऑपरेशन का स्वरूप, उद्देश्य, फ़ायदे, जोखिम और विकल्प मुझे मेरी समझ की भाषा में समझा दिए गए हैं। मुझे सवाल पूछने का मौक़ा मिला और उनके जवाब दिए गए। मैं समझता/समझती हूँ कि नतीजे की कोई गारंटी नहीं दी गई है। मैं इस ऑपरेशन, ऑपरेशन के दौरान मेरे हित में सर्जन द्वारा ज़रूरी समझी गई किसी अतिरिक्त प्रक्रिया, और बेहोशी (एनेस्थीसिया) के लिए अपनी सहमति देता/देती हूँ।",
};
