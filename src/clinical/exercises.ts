import { FLOOR_Y as F, joints, type Frame, type Joint, type Pose } from "./exercise-art";

/**
 * Home exercise library (P1). Content is code, like the exam templates: versioned, reviewed in pull requests,
 * and identical on screen, on paper and on WhatsApp. Doses are conservative starting points for adults; the
 * doctor picks the protocol and can drop individual exercises per patient.
 *
 * Clinical review: the wording and doses follow common physiotherapy home programmes but must be signed off by the
 * clinic's physiotherapist before pilots (see README → Exercise handouts).
 */
export type Bilingual = { en: string; hi: string };
export type Exercise = {
  id: string;
  name: Bilingual;
  steps: { en: string[]; hi: string[] };
  dose: Bilingual;
  caution?: Bilingual;
  frames: Frame[];
};
export type Protocol = {
  id: string;
  version: number;
  title: Bilingual;
  /** ICD-10 prefixes that suggest this protocol in the consult. */
  icd: string[];
  /** Surgical procedure codes that suggest it (post-op rehab). */
  procedures?: string[];
  intro: Bilingual;
  exercises: string[];
};

// ── Dose wording ──
function dose(o: { reps?: number; hold?: number; sets?: number; perDay?: number; minutes?: number }): Bilingual {
  return {
    en: [o.reps && `${o.reps} times`, o.hold && `hold ${o.hold} s`, o.minutes && `${o.minutes} min`, o.sets && `${o.sets} sets`, o.perDay && `${o.perDay}× a day`].filter(Boolean).join(" · "),
    hi: [o.reps && `${o.reps} बार`, o.hold && `${o.hold} सेकंड रोकें`, o.minutes && `${o.minutes} मिनट`, o.sets && `${o.sets} सेट`, o.perDay && `दिन में ${o.perDay} बार`].filter(Boolean).join(" · "),
  };
}

// ── Pose builders ──
const stand = (x: number, o: Partial<Pose> = {}): Pose => ({ hip: [x, F - 53], torso: 180, armN: [6, 10], armF: [-4, 2], legN: [0, 0, 90], legF: [2, 2, 92], ...o });
const supine = (x: number, o: Partial<Pose> = {}): Pose => ({ hip: [x, F - 7], torso: -90, armN: [92, 90], armF: [88, 88], legN: [90, 90, 180], legF: [90, 90, 180], ...o });
const hook = { legN: [135, 35, 90] as [number, number, number], legF: [137, 37, 90] as [number, number, number] };
const sit = (chairX: number, o: Partial<Pose> = {}): Pose => ({ hip: [chairX - 3, F - 29], torso: 180, armN: [10, 70], armF: [5, 60], legN: [90, 0, 90], legF: [88, -2, 88], ...o });
const longSit = (x: number, o: Partial<Pose> = {}): Pose => ({ hip: [x, F - 7], torso: 175, armN: [110, 100], armF: [100, 95], legN: [90, 90, 180], legF: [90, 90, 180], ...o });
const prone = (x: number, o: Partial<Pose> = {}): Pose => ({ hip: [x, F - 7], torso: 90, head: -10, armN: [-60, 90], armF: [-55, 92], legN: [-90, -90, 10], legF: [-90, -90, 10], ...o });
const quad = (x: number, o: Partial<Pose> = {}): Pose => ({ hip: [x, F - 27], torso: 112, armN: [0, 0], armF: [2, 2], legN: [0, -90, -90], legF: [2, -88, -90], ...o });
const at = (p: Pose, j: Joint) => joints(p)[j];
const floor = { type: "floor" } as const;
const mat = { type: "mat" } as const;

// ── Exercises ──
const EX: Exercise[] = [];
const ex = (e: Exercise) => EX.push(e);

// Knee & hip
{
  const a = supine(95, { legN: [86, 96, 180] });
  const b = supine(95);
  ex({
    id: "quad_set",
    name: { en: "Static quadriceps (quad sets)", hi: "जांघ की मांसपेशी कसना (क्वाड सेट)" },
    steps: {
      en: ["Lie on your back with a small rolled towel under the knee.", "Tighten the front of the thigh and press the back of the knee down into the towel.", "Hold, then relax slowly."],
      hi: ["पीठ के बल लेटें, घुटने के नीचे छोटा मुड़ा तौलिया रखें।", "जांघ के आगे की मांसपेशी कसें और घुटने के पीछे से तौलिये को नीचे दबाएँ।", "रोककर रखें, फिर धीरे से ढीला छोड़ें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 3 }),
    frames: [
      { pose: a, props: [mat, { type: "ball", at: [a.hip[0] + 27, F - 6], r: 4 }] },
      { pose: b, props: [mat, { type: "ball", at: [b.hip[0] + 27, F - 6], r: 4 }], arrows: [{ from: [at(b, "kneeN")[0], F - 26], to: [at(b, "kneeN")[0], F - 13], bend: 0 }] },
    ],
  });
}
{
  const a = supine(80, hook.legF ? { legF: hook.legF } : {});
  const b = supine(80, { legF: hook.legF, legN: [118, 118, 208] });
  ex({
    id: "slr",
    name: { en: "Straight leg raise", hi: "सीधा पैर उठाना" },
    steps: {
      en: ["Lie on your back, other knee bent.", "Tighten the thigh of the straight leg, then lift it to the height of the bent knee.", "Hold, lower slowly. Keep the knee straight throughout."],
      hi: ["पीठ के बल लेटें, दूसरा घुटना मोड़ें।", "सीधे पैर की जांघ कसें और उसे मुड़े घुटने की ऊँचाई तक उठाएँ।", "रोकें, फिर धीरे से नीचे लाएँ। घुटना पूरे समय सीधा रखें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 2 }),
    frames: [
      { pose: a, props: [mat] },
      { pose: b, props: [mat], arrows: [{ from: at(a, "toeN"), to: at(b, "toeN"), bend: 0.3 }] },
    ],
  });
}
{
  const a = supine(80, { legF: [90, 90, 180] });
  const b = supine(80, { legN: [140, 40, 92] });
  ex({
    id: "heel_slide",
    name: { en: "Heel slides", hi: "एड़ी खिसकाना" },
    steps: {
      en: ["Lie on your back with legs straight.", "Slide the heel towards your buttock, bending the knee as far as is comfortable.", "Hold, then slide it back out."],
      hi: ["पीठ के बल पैर सीधे करके लेटें।", "एड़ी को ज़मीन पर खिसकाते हुए कूल्हे की ओर लाएँ, जितना आराम से घुटना मुड़े।", "रोकें, फिर वापस सीधा करें।"],
    },
    dose: dose({ reps: 10, hold: 3, perDay: 3 }),
    frames: [
      { pose: a, props: [mat] },
      { pose: b, props: [mat], arrows: [{ from: [at(a, "footN")[0], F - 3], to: [at(b, "footN")[0] + 6, F - 3], bend: 0 }] },
    ],
  });
}
{
  const a = sit(55, { torso: 160, armN: [80, 95], armF: [75, 90] });
  const b = stand(64, { armN: [80, 90], armF: [75, 88] });
  ex({
    id: "sit_to_stand",
    name: { en: "Sit to stand", hi: "कुर्सी से उठना-बैठना" },
    steps: {
      en: ["Sit near the front of a firm chair, feet flat and slightly apart.", "Lean forward and stand up without using your hands if you can.", "Sit back down slowly and with control."],
      hi: ["मज़बूत कुर्सी के आगे के हिस्से पर बैठें, पैर ज़मीन पर थोड़े खुले रखें।", "आगे झुकें और हो सके तो हाथों का सहारा लिए बिना खड़े हों।", "धीरे-धीरे और नियंत्रण से वापस बैठें।"],
    },
    dose: dose({ reps: 10, sets: 2, perDay: 1 }),
    caution: { en: "Use a chair with armrests if you feel unsteady.", hi: "अस्थिर लगे तो हत्थे वाली कुर्सी इस्तेमाल करें।" },
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 55 }] },
      { pose: b, props: [floor, { type: "chair", x: 50 }], arrows: [{ from: [96, 88], to: [96, 52], bend: 0 }] },
    ],
  });
}
{
  const a = sit(70);
  const b = sit(70, { legN: [90, 88, 178] });
  ex({
    id: "seated_knee_ext",
    name: { en: "Seated knee straightening", hi: "बैठकर घुटना सीधा करना" },
    steps: {
      en: ["Sit tall on a chair.", "Straighten one knee fully and tighten the thigh.", "Hold, then lower slowly."],
      hi: ["कुर्सी पर सीधे बैठें।", "एक घुटना पूरी तरह सीधा करें और जांघ कसें।", "रोकें, फिर धीरे से नीचे लाएँ।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 2 }),
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 70 }] },
      { pose: b, props: [floor, { type: "chair", x: 70 }], arrows: [{ from: at(a, "footN"), to: at(b, "footN"), bend: -0.35 }] },
    ],
  });
}
{
  const a = stand(70, { armN: [60, 80], armF: [55, 78] });
  const b: Pose = { ...a, hip: [70, F - 57], legN: [0, 0, 64], legF: [2, 2, 66] };
  ex({
    id: "calf_raise",
    name: { en: "Heel raises", hi: "एड़ी उठाना" },
    steps: {
      en: ["Stand holding the back of a chair.", "Rise up onto your toes.", "Hold, then lower your heels slowly."],
      hi: ["कुर्सी की पीठ पकड़कर खड़े हों।", "पंजों के बल ऊपर उठें।", "रोकें, फिर एड़ियाँ धीरे से नीचे लाएँ।"],
    },
    dose: dose({ reps: 15, hold: 2, perDay: 2 }),
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 112, facing: -1 }] },
      { pose: b, props: [floor, { type: "chair", x: 112, facing: -1 }], arrows: [{ from: [52, F - 34], to: [52, F - 46], bend: 0 }] },
    ],
  });
}
{
  const a = stand(70, { armN: [60, 80], armF: [55, 78] });
  const b = stand(66, { hip: [62, F - 44], torso: 165, armN: [65, 82], armF: [60, 80], legN: [45, -18, 90], legF: [47, -16, 92] });
  ex({
    id: "mini_squat",
    name: { en: "Mini squats", hi: "हल्की उठक-बैठक (मिनी स्क्वाट)" },
    steps: {
      en: ["Stand holding a chair, feet hip-width apart.", "Bend the knees a little, as if starting to sit, keeping knees over the toes.", "Hold, then stand up straight."],
      hi: ["कुर्सी पकड़कर खड़े हों, पैर कूल्हों जितने खुले।", "घुटने थोड़े मोड़ें, जैसे बैठने लगे हों; घुटने पंजों की सीध में रखें।", "रोकें, फिर सीधे खड़े हों।"],
    },
    dose: dose({ reps: 10, hold: 3, perDay: 2 }),
    caution: { en: "Only bend as far as is pain-free (about a quarter squat).", hi: "उतना ही मोड़ें जितना दर्द न हो (लगभग चौथाई)।" },
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 112, facing: -1 }] },
      { pose: b, props: [floor, { type: "chair", x: 112, facing: -1 }], arrows: [{ from: [40, F - 62], to: [40, F - 48], bend: 0 }] },
    ],
  });
}
{
  const a = prone(85);
  const b = prone(85, { legN: [-90, 175, 85] });
  ex({
    id: "prone_knee_bend",
    name: { en: "Knee bends lying on your front", hi: "पेट के बल लेटकर घुटना मोड़ना" },
    steps: {
      en: ["Lie on your front.", "Bend one knee, bringing the heel towards your buttock.", "Hold, then lower slowly."],
      hi: ["पेट के बल लेटें।", "एक घुटना मोड़ें और एड़ी को कूल्हे की ओर लाएँ।", "रोकें, फिर धीरे से नीचे लाएँ।"],
    },
    dose: dose({ reps: 10, hold: 3, perDay: 2 }),
    frames: [
      { pose: a, props: [mat] },
      { pose: b, props: [mat], arrows: [{ from: at(a, "footN"), to: at(b, "footN"), bend: 0.35 }] },
    ],
  });
}
{
  const a = supine(70, { legN: [90, 90, 215], legF: [90, 90, 215] });
  const b = supine(70, { legN: [90, 90, 135], legF: [90, 90, 135] });
  ex({
    id: "ankle_pumps",
    name: { en: "Ankle pumps", hi: "टखना ऊपर-नीचे करना" },
    steps: {
      en: ["Lie or sit with legs straight.", "Pull your toes up towards you, then point them away.", "Keep a steady rhythm."],
      hi: ["पैर सीधे करके लेटें या बैठें।", "पंजों को अपनी ओर खींचें, फिर दूर की ओर नीचे करें।", "एक लय में करते रहें।"],
    },
    dose: dose({ reps: 20, perDay: 6 }),
    caution: { en: "After surgery, do these every hour while awake: they help prevent clots.", hi: "सर्जरी के बाद जागते हुए हर घंटे करें: इससे खून के थक्के बनने से बचाव होता है।" },
    frames: [
      { pose: a, props: [mat], arrows: [{ from: [at(b, "toeN")[0] + 4, at(b, "toeN")[1] - 4], to: [at(a, "toeN")[0] + 2, at(a, "toeN")[1] - 6], bend: 0.35 }] },
      { pose: b, props: [mat], arrows: [{ from: [at(a, "toeN")[0] + 2, at(a, "toeN")[1] - 6], to: [at(b, "toeN")[0] + 4, at(b, "toeN")[1] - 4], bend: -0.35 }] },
    ],
  });
}
{
  const p = supine(80);
  ex({
    id: "heel_prop",
    name: { en: "Knee straightening stretch (heel prop)", hi: "घुटना सीधा करने का खिंचाव" },
    steps: {
      en: ["Lie on your back with a rolled towel under the heel, nothing under the knee.", "Let the knee sag straight; tighten the thigh to push it further.", "Rest in this position."],
      hi: ["पीठ के बल लेटें, एड़ी के नीचे मुड़ा तौलिया रखें, घुटने के नीचे कुछ नहीं।", "घुटने को सीधा नीचे झुकने दें; जांघ कसकर और सीधा करें।", "इसी स्थिति में आराम करें।"],
    },
    dose: dose({ minutes: 5, perDay: 3 }),
    frames: [{ pose: { ...p, legN: [86, 94, 182] }, props: [mat, { type: "ball", at: [p.hip[0] + 50, F - 5], r: 5 }], arrows: [{ from: [p.hip[0] + 27, F - 30], to: [p.hip[0] + 27, F - 15], bend: 0 }] }],
  });
}
{
  const a = stand(78, { armN: [60, 80], armF: [55, 78] });
  const b = stand(78, { armN: [60, 80], armF: [55, 78], legN: [-25, -25, 65] });
  ex({
    id: "standing_hip_ext",
    name: { en: "Standing hip extension", hi: "खड़े होकर पैर पीछे ले जाना" },
    steps: {
      en: ["Stand holding the back of a chair.", "Keeping the knee straight and body upright, take one leg backwards.", "Hold, then bring it back. Don't lean forward."],
      hi: ["कुर्सी की पीठ पकड़कर खड़े हों।", "घुटना सीधा और शरीर सीधा रखते हुए एक पैर पीछे ले जाएँ।", "रोकें, फिर वापस लाएँ। आगे न झुकें।"],
    },
    dose: dose({ reps: 10, hold: 3, perDay: 2 }),
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 118, facing: -1 }] },
      { pose: b, props: [floor, { type: "chair", x: 118, facing: -1 }], arrows: [{ from: at(a, "footN"), to: at(b, "footN"), bend: -0.3 }] },
    ],
  });
}
{
  const a = stand(78, { armN: [60, 80], armF: [55, 78] });
  const b = stand(78, { armN: [60, 80], armF: [55, 78], legN: [65, 0, 90] });
  ex({
    id: "standing_march",
    name: { en: "Standing knee lifts", hi: "खड़े होकर घुटना उठाना" },
    steps: {
      en: ["Stand holding the back of a chair.", "Lift one knee in front of you, no higher than your hip.", "Lower slowly and change legs."],
      hi: ["कुर्सी की पीठ पकड़कर खड़े हों।", "एक घुटना सामने उठाएँ, कूल्हे से ऊँचा नहीं।", "धीरे से नीचे लाएँ और पैर बदलें।"],
    },
    dose: dose({ reps: 10, perDay: 2 }),
    caution: { en: "After hip replacement: keep the knee below hip level.", hi: "कूल्हा बदलने के बाद: घुटना कूल्हे के स्तर से नीचे रखें।" },
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 118, facing: -1 }] },
      { pose: b, props: [floor, { type: "chair", x: 118, facing: -1 }], arrows: [{ from: at(a, "kneeN"), to: at(b, "kneeN"), bend: 0.3 }] },
    ],
  });
}
{
  const a = supine(80, hook);
  ex({
    id: "glute_squeeze",
    name: { en: "Buttock squeezes", hi: "कूल्हे की मांसपेशी कसना" },
    steps: {
      en: ["Lie on your back (knees bent or straight).", "Squeeze your buttocks together firmly.", "Hold, then relax."],
      hi: ["पीठ के बल लेटें (घुटने मुड़े या सीधे)।", "दोनों कूल्हों को ज़ोर से आपस में कसें।", "रोकें, फिर ढीला छोड़ें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 3 }),
    frames: [{ pose: a, props: [mat], arrows: [{ from: [a.hip[0] - 14, F - 22], to: [a.hip[0] - 2, F - 15], bend: 0.2 }, { from: [a.hip[0] + 14, F - 22], to: [a.hip[0] + 2, F - 15], bend: -0.2 }] }],
  });
}

// Shoulder
{
  const p = stand(62, { torso: 115, armN: [2, 0], armF: [60, 80], legN: [-5, -5, 85], legF: [12, 8, 98] });
  ex({
    id: "pendulum",
    name: { en: "Pendulum", hi: "हाथ झुलाना (पेंडुलम)" },
    steps: {
      en: ["Lean forward with your good hand on a table.", "Let the painful arm hang loose.", "Gently swing it in small circles, forwards-backwards and side to side. Let gravity do the work."],
      hi: ["अच्छे हाथ से मेज़ का सहारा लेकर आगे झुकें।", "दर्द वाले हाथ को ढीला लटकने दें।", "उसे धीरे-धीरे छोटे गोलों में, आगे-पीछे और दाएँ-बाएँ झुलाएँ। ज़ोर न लगाएँ।"],
    },
    dose: dose({ minutes: 2, perDay: 4 }),
    frames: [{ pose: p, props: [floor, { type: "table", x: 104, w: 46, h: 48 }], arrows: [{ from: [at(p, "handN")[0] - 12, at(p, "handN")[1] + 2], to: [at(p, "handN")[0] + 12, at(p, "handN")[1] + 2], bend: 0.6 }] }],
  });
}
{
  const a = stand(78, { armN: [110, 100], armF: [-4, 2] });
  const b = stand(80, { armN: [160, 168], armF: [-4, 2] });
  ex({
    id: "wall_climb",
    name: { en: "Wall finger walk", hi: "दीवार पर उंगलियों से चढ़ना" },
    steps: {
      en: ["Stand facing a wall, an arm's length away.", "Walk your fingers up the wall as high as is comfortable.", "Hold, then walk them back down. Step closer as it gets easier."],
      hi: ["दीवार की ओर मुँह करके, एक हाथ की दूरी पर खड़े हों।", "उंगलियों से दीवार पर जितना आराम से हो, ऊपर चढ़ें।", "रोकें, फिर धीरे से नीचे आएँ। आसान हो तो थोड़ा पास खड़े हों।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 3 }),
    frames: [
      { pose: a, props: [floor, { type: "wall", x: 118 }], scale: 0.82 },
      { pose: b, props: [floor, { type: "wall", x: 118 }], arrows: [{ from: [110, 52], to: [110, 4], bend: 0 }], scale: 0.82 },
    ],
  });
}
{
  const p = stand(75, { armN: [-25, -120], armF: [195, 15] });
  ex({
    id: "towel_ir",
    name: { en: "Towel stretch behind the back", hi: "पीठ के पीछे तौलिये से खिंचाव" },
    steps: {
      en: ["Hold a towel over your shoulder with the good hand; grab the lower end behind your back with the painful hand.", "Pull the towel up gently with the good hand.", "Hold, then relax."],
      hi: ["अच्छे हाथ से तौलिया कंधे के ऊपर से पकड़ें; दर्द वाले हाथ से पीठ के पीछे नीचे का सिरा पकड़ें।", "अच्छे हाथ से तौलिया धीरे से ऊपर खींचें।", "रोकें, फिर ढीला छोड़ें।"],
    },
    dose: dose({ reps: 10, hold: 10, perDay: 2 }),
    frames: [{ pose: p, props: [floor, { type: "line", from: "handF", to: "handN", style: "towel" }], arrows: [{ from: [at(p, "handF")[0] - 12, at(p, "handF")[1] + 10], to: [at(p, "handF")[0] - 12, at(p, "handF")[1] - 8], bend: 0 }] }],
  });
}
{
  const a = supine(95, { ...hook, armN: [180, 180], armF: [178, 178] });
  const b = supine(95, { ...hook, armN: [-125, -125], armF: [-123, -123] });
  ex({
    id: "wand_flexion",
    name: { en: "Stick-assisted arm raise", hi: "डंडे की मदद से हाथ ऊपर उठाना" },
    steps: {
      en: ["Lie on your back holding a stick with both hands.", "Use the good arm to lift both arms up and back over your head.", "Hold where you feel a stretch, then lower slowly."],
      hi: ["पीठ के बल लेटें, दोनों हाथों से एक डंडा पकड़ें।", "अच्छे हाथ से ज़ोर लगाकर दोनों हाथ ऊपर और सिर के पीछे ले जाएँ।", "जहाँ खिंचाव लगे वहाँ रोकें, फिर धीरे से नीचे लाएँ।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 2 }),
    frames: [
      { pose: a, props: [mat, { type: "line", from: [at(a, "handN")[0] - 2, at(a, "handN")[1] - 1], to: [at(a, "handN")[0] + 2, at(a, "handN")[1] + 1], style: "stick" }] },
      { pose: b, props: [mat], arrows: [{ from: at(a, "handN"), to: at(b, "handN"), bend: 0.35 }] },
    ],
  });
}
{
  const p = stand(72, { armN: [90, 90], armF: [60, 125] });
  ex({
    id: "cross_body",
    name: { en: "Cross-body stretch", hi: "हाथ को छाती के आर-पार खींचना" },
    steps: {
      en: ["Bring the painful arm across your chest.", "With the other hand, gently pull it closer at the elbow.", "Hold the stretch at the back of the shoulder."],
      hi: ["दर्द वाले हाथ को छाती के सामने से दूसरी ओर लाएँ।", "दूसरे हाथ से कोहनी के पास पकड़कर धीरे से पास खींचें।", "कंधे के पीछे खिंचाव महसूस करते हुए रोकें।"],
    },
    dose: dose({ reps: 5, hold: 20, perDay: 2 }),
    frames: [{ pose: p, props: [floor], arrows: [{ from: [at(p, "elbowN")[0] + 10, at(p, "elbowN")[1] - 10], to: [at(p, "elbowN")[0] - 4, at(p, "elbowN")[1] - 10], bend: 0 }] }],
  });
}
{
  const a = stand(66, { armN: [90, 90], armF: [88, 88] });
  const b = stand(66, { armN: [-40, 85], armF: [-38, 87] });
  ex({
    id: "band_row",
    name: { en: "Rows with a band", hi: "बैंड से खींचना (रो)" },
    steps: {
      en: ["Tie an exercise band to a door handle; hold the ends with arms straight in front.", "Pull your elbows back, squeezing the shoulder blades together.", "Return slowly."],
      hi: ["व्यायाम बैंड को दरवाज़े के हैंडल से बाँधें; हाथ सामने सीधे रखकर सिरे पकड़ें।", "कोहनियाँ पीछे खींचें और कंधे की हड्डियाँ आपस में दबाएँ।", "धीरे से वापस लाएँ।"],
    },
    dose: dose({ reps: 10, sets: 2, perDay: 1 }),
    frames: [
      { pose: a, props: [floor, { type: "wall", x: 146 }, { type: "line", from: "handN", to: [146, 52], style: "band" }] },
      { pose: b, props: [floor, { type: "wall", x: 146 }, { type: "line", from: "handN", to: [146, 52], style: "band" }], arrows: [{ from: [at(a, "elbowN")[0], 30], to: [at(b, "elbowN")[0], 30], bend: 0 }] },
    ],
  });
}
{
  const a = stand(80, { torso: 168, armN: [110, 95], armF: [108, 93] });
  const b = stand(76, { torso: 160, armN: [140, 40], armF: [138, 38] });
  ex({
    id: "wall_pushup",
    name: { en: "Wall push-ups", hi: "दीवार पर पुश-अप" },
    steps: {
      en: ["Stand facing a wall, hands on it at shoulder height.", "Bend the elbows to bring your chest towards the wall.", "Push back out. Keep your body straight."],
      hi: ["दीवार की ओर खड़े हों, हाथ कंधे की ऊँचाई पर दीवार पर रखें।", "कोहनियाँ मोड़कर छाती को दीवार की ओर लाएँ।", "वापस धक्का दें। शरीर सीधा रखें।"],
    },
    dose: dose({ reps: 10, sets: 2, perDay: 1 }),
    frames: [
      { pose: a, props: [floor, { type: "wall", x: 132 }] },
      { pose: b, props: [floor, { type: "wall", x: 132 }], arrows: [{ from: [100, 18], to: [116, 18], bend: 0 }] },
    ],
  });
}

// Back
{
  const a = supine(85, hook);
  const b = supine(85, { legF: hook.legF, legN: [-150, 100, 190], armN: [150, 118], armF: [148, 116] });
  ex({
    id: "knee_to_chest",
    name: { en: "Knee to chest", hi: "घुटना छाती की ओर" },
    steps: {
      en: ["Lie on your back with knees bent.", "Hold one knee and gently pull it towards your chest.", "Hold, then lower and change legs."],
      hi: ["पीठ के बल घुटने मोड़कर लेटें।", "एक घुटना पकड़ें और धीरे से छाती की ओर खींचें।", "रोकें, फिर नीचे लाएँ और पैर बदलें।"],
    },
    dose: dose({ reps: 5, hold: 20, perDay: 2 }),
    frames: [
      { pose: a, props: [mat] },
      { pose: b, props: [mat], arrows: [{ from: at(a, "kneeN"), to: at(b, "kneeN"), bend: 0.3 }] },
    ],
  });
}
{
  const p = supine(85, hook);
  ex({
    id: "pelvic_tilt",
    name: { en: "Pelvic tilt", hi: "कमर ज़मीन पर दबाना (पेल्विक टिल्ट)" },
    steps: {
      en: ["Lie on your back with knees bent.", "Tighten your tummy and flatten your lower back into the floor.", "Hold, then relax. Breathe normally."],
      hi: ["पीठ के बल घुटने मोड़कर लेटें।", "पेट की मांसपेशी कसें और कमर का निचला हिस्सा ज़मीन पर दबाएँ।", "रोकें, फिर ढीला छोड़ें। साँस सामान्य रखें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 2 }),
    frames: [{ pose: p, props: [mat], arrows: [{ from: [p.hip[0] - 16, F - 28], to: [p.hip[0] - 16, F - 14], bend: 0 }] }],
  });
}
{
  const a = supine(85, hook);
  const kneeA = at(a, "kneeN");
  const footA = at(a, "footN");
  const b: Pose = { ...a, hip: [a.hip[0] + 2, F - 27], torso: -58, armN: [100, 92], armF: [98, 90], legN: [100, 8, 92], legF: [102, 10, 94] };
  void kneeA;
  void footA;
  ex({
    id: "bridge",
    name: { en: "Bridging", hi: "कूल्हे उठाना (ब्रिज)" },
    steps: {
      en: ["Lie on your back with knees bent, feet flat.", "Squeeze your buttocks and lift your hips until your body is in a line from shoulders to knees.", "Hold, then lower slowly."],
      hi: ["पीठ के बल घुटने मोड़कर लेटें, पैर ज़मीन पर।", "कूल्हे कसें और उन्हें इतना उठाएँ कि कंधे से घुटने तक शरीर एक सीध में हो।", "रोकें, फिर धीरे से नीचे लाएँ।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 1 }),
    frames: [
      { pose: a, props: [mat] },
      { pose: b, props: [mat], arrows: [{ from: [a.hip[0], F - 12], to: [b.hip[0], F - 32], bend: 0 }] },
    ],
  });
}
{
  const a = quad(60, { torso: 110, head: 45 });
  const b = quad(60, { torso: 116, head: -25 });
  ex({
    id: "cat_camel",
    name: { en: "Cat–camel", hi: "बिल्ली-ऊँट (कैट-कैमल)" },
    steps: {
      en: ["Get on your hands and knees.", "Slowly round your back up towards the ceiling, tucking the chin in.", "Then let the back sag gently and look up. Move within comfort."],
      hi: ["हाथों और घुटनों के बल आ जाएँ।", "धीरे से पीठ को ऊपर गोल करें, ठोड़ी अंदर करें।", "फिर पीठ को धीरे से नीचे झुकने दें और ऊपर देखें। आराम की सीमा में करें।"],
    },
    dose: dose({ reps: 10, perDay: 2 }),
    frames: [
      { pose: a, props: [mat], arrows: [{ from: [70, 48], to: [84, 40], bend: 0.3 }] },
      { pose: b, props: [mat], arrows: [{ from: [70, 46], to: [84, 54], bend: -0.3 }] },
    ],
  });
}
{
  const a = prone(70, { armN: [84, 92], armF: [86, 94] });
  const b: Pose = { ...prone(70), torso: 122, head: -10, armN: [2, 90], armF: [4, 92] };
  ex({
    id: "prone_press_up",
    name: { en: "Back extension on elbows (press-up)", hi: "पेट के बल कोहनियों पर ऊपर उठना" },
    steps: {
      en: ["Lie on your front with elbows under your shoulders.", "Prop your upper body up on your forearms, keeping the hips on the floor and the back relaxed. If comfortable, progress to straight arms.", "Hold, then lower slowly."],
      hi: ["पेट के बल लेटें, कोहनियाँ कंधों के नीचे।", "कूल्हे ज़मीन पर रखते हुए कोहनियों के सहारे ऊपरी शरीर उठाएँ, कमर ढीली रखें। आराम से हो तो हाथ सीधे करके उठें।", "रोकें, फिर धीरे से नीचे आएँ।"],
    },
    dose: dose({ reps: 10, hold: 2, perDay: 3 }),
    caution: { en: "Stop if leg pain or tingling spreads further down the leg.", hi: "पैर में दर्द या झनझनाहट नीचे तक फैले तो रोक दें।" },
    frames: [
      { pose: a, props: [mat] },
      { pose: b, props: [mat], arrows: [{ from: [at(a, "head")[0] - 6, F - 18], to: [at(b, "head")[0] - 10, at(b, "head")[1] + 2], bend: -0.3 }] },
    ],
  });
}
{
  const a = quad(60);
  const b = quad(60, { armN: [96, 96], legF: [-90, -90, -60] });
  ex({
    id: "bird_dog",
    name: { en: "Bird-dog", hi: "बर्ड-डॉग (हाथ-पैर सीधे करना)" },
    steps: {
      en: ["Get on your hands and knees, back flat.", "Stretch one arm forward and the opposite leg back, level with your body.", "Hold without twisting, then change sides."],
      hi: ["हाथों और घुटनों के बल आएँ, पीठ सीधी।", "एक हाथ आगे और उल्टी तरफ़ का पैर पीछे, शरीर की सीध में फैलाएँ।", "बिना मुड़े रोकें, फिर दूसरी तरफ़ करें।"],
    },
    dose: dose({ reps: 8, hold: 5, perDay: 1 }),
    frames: [{ pose: a, props: [mat] }, { pose: b, props: [mat] }],
  });
}

// Neck
{
  const a = sit(65);
  const b = sit(65, { head: 14 });
  ex({
    id: "chin_tuck",
    name: { en: "Chin tucks", hi: "ठोड़ी अंदर करना (चिन टक)" },
    steps: {
      en: ["Sit tall, looking straight ahead.", "Glide your chin straight back, making a 'double chin'. Don't tilt your head down.", "Hold, then relax."],
      hi: ["सीधे बैठें, सामने देखें।", "ठोड़ी को सीधे पीछे की ओर ले जाएँ (डबल चिन बनाएँ)। सिर नीचे न झुकाएँ।", "रोकें, फिर ढीला छोड़ें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 3 }),
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 65 }] },
      { pose: b, props: [floor, { type: "chair", x: 65 }], arrows: [{ from: [at(b, "head")[0] + 22, at(b, "head")[1]], to: [at(b, "head")[0] + 11, at(b, "head")[1]], bend: 0 }] },
    ],
  });
}
{
  const p = sit(65, { head: 55 });
  ex({
    id: "neck_flexion_stretch",
    name: { en: "Chin to chest stretch", hi: "ठोड़ी छाती की ओर खिंचाव" },
    steps: {
      en: ["Sit tall.", "Slowly bring your chin down towards your chest until you feel a stretch at the back of the neck.", "Hold, then lift slowly."],
      hi: ["सीधे बैठें।", "धीरे से ठोड़ी को छाती की ओर लाएँ, जब तक गर्दन के पीछे खिंचाव न लगे।", "रोकें, फिर धीरे से सिर उठाएँ।"],
    },
    dose: dose({ reps: 5, hold: 15, perDay: 2 }),
    frames: [{ pose: p, props: [floor, { type: "chair", x: 65 }], arrows: [{ from: [at(p, "head")[0] + 2, at(p, "head")[1] - 14], to: [at(p, "head")[0] + 13, at(p, "head")[1] - 2], bend: -0.4 }] }],
  });
}
{
  const p = sit(65);
  const s = at(p, "shoulder");
  ex({
    id: "shoulder_rolls",
    name: { en: "Shoulder rolls", hi: "कंधे घुमाना" },
    steps: {
      en: ["Sit or stand tall with arms relaxed.", "Lift the shoulders up, roll them back and down in a smooth circle.", "Repeat slowly."],
      hi: ["सीधे बैठें या खड़े हों, हाथ ढीले।", "कंधे ऊपर उठाएँ, फिर पीछे और नीचे गोल घुमाएँ।", "धीरे-धीरे दोहराएँ।"],
    },
    dose: dose({ reps: 10, perDay: 3 }),
    frames: [{ pose: p, props: [floor, { type: "chair", x: 65 }], arrows: [{ from: [s[0] + 8, s[1] - 2], to: [s[0] - 10, s[1] - 4], bend: 0.7 }] }],
  });
}
{
  const a = sit(65, { armN: [10, 70] });
  const b = sit(65, { armN: [-25, 60], armF: [-20, 60] });
  ex({
    id: "scap_squeeze",
    name: { en: "Shoulder blade squeeze", hi: "कंधे की हड्डियाँ पीछे दबाना" },
    steps: {
      en: ["Sit tall with arms relaxed.", "Squeeze your shoulder blades back and down, as if holding a pencil between them.", "Hold, then relax."],
      hi: ["सीधे बैठें, हाथ ढीले।", "कंधे की हड्डियों को पीछे और नीचे दबाएँ, जैसे उनके बीच पेंसिल पकड़नी हो।", "रोकें, फिर ढीला छोड़ें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 3 }),
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 65 }] },
      { pose: b, props: [floor, { type: "chair", x: 65 }], arrows: [{ from: [at(b, "elbowN")[0] + 12, at(b, "elbowN")[1]], to: [at(b, "elbowN")[0] - 2, at(b, "elbowN")[1]], bend: 0 }] },
    ],
  });
}

// Foot & ankle
{
  const p = stand(70, { torso: 165, armN: [120, 95], armF: [118, 93], legN: [-20, -20, 70], legF: [18, -8, 98] });
  ex({
    id: "calf_stretch_wall",
    name: { en: "Calf stretch against a wall", hi: "दीवार के सहारे पिंडली का खिंचाव" },
    steps: {
      en: ["Stand facing a wall, hands on it. Put the leg to stretch behind, heel on the floor.", "Bend the front knee and lean towards the wall, keeping the back knee straight.", "Hold the stretch in the back calf."],
      hi: ["दीवार की ओर हाथ टिकाकर खड़े हों। खिंचाव वाला पैर पीछे रखें, एड़ी ज़मीन पर।", "आगे वाला घुटना मोड़ें और दीवार की ओर झुकें; पीछे वाला घुटना सीधा रखें।", "पीछे वाली पिंडली में खिंचाव पर रोकें।"],
    },
    dose: dose({ reps: 3, hold: 30, perDay: 3 }),
    frames: [{ pose: p, props: [floor, { type: "wall", x: 128 }], arrows: [{ from: [at(p, "head")[0] - 6, 4], to: [at(p, "head")[0] + 10, 4], bend: 0 }] }],
  });
}
{
  const p = longSit(45, { armN: [110, 98], armF: [108, 96], legN: [90, 90, 200] });
  ex({
    id: "towel_calf_stretch",
    name: { en: "Towel stretch for the sole", hi: "तौलिये से तलवे का खिंचाव" },
    steps: {
      en: ["Sit with legs straight. Loop a towel around the ball of the foot.", "Pull the towel towards you, keeping the knee straight.", "Hold. Best done first thing in the morning before standing."],
      hi: ["पैर सीधे करके बैठें। तौलिया पंजे के आगे के हिस्से पर लपेटें।", "घुटना सीधा रखते हुए तौलिया अपनी ओर खींचें।", "रोकें। सुबह उठकर खड़े होने से पहले करना सबसे अच्छा है।"],
    },
    dose: dose({ reps: 3, hold: 30, perDay: 3 }),
    frames: [{ pose: p, props: [mat, { type: "line", from: "handN", to: "toeN", style: "towel" }], arrows: [{ from: [at(p, "toeN")[0] - 2, at(p, "toeN")[1] - 10], to: [at(p, "toeN")[0] - 14, at(p, "toeN")[1] - 12], bend: 0.3 }] }],
  });
}
{
  const a = sit(55);
  ex({
    id: "foot_roll",
    name: { en: "Rolling the sole on a bottle", hi: "तलवे के नीचे बोतल घुमाना" },
    steps: {
      en: ["Sit on a chair with a ball or a chilled water bottle under the foot.", "Roll it slowly from heel to toes with gentle pressure.", "Keep going for a couple of minutes."],
      hi: ["कुर्सी पर बैठें, पैर के नीचे गेंद या ठंडी पानी की बोतल रखें।", "हल्का दबाव देते हुए एड़ी से पंजे तक धीरे-धीरे घुमाएँ।", "दो-तीन मिनट तक करें।"],
    },
    dose: dose({ minutes: 2, perDay: 2 }),
    frames: [{ pose: { ...a, legN: [90, 5, 95] }, props: [floor, { type: "chair", x: 55 }, { type: "ball", at: [at(a, "footN")[0] + 6, F - 4], r: 4 }], arrows: [{ from: [at(a, "footN")[0] - 6, F - 12], to: [at(a, "footN")[0] + 18, F - 12], bend: 0 }] }],
  });
}
{
  const a = sit(55);
  ex({
    id: "towel_scrunch",
    name: { en: "Towel scrunches", hi: "उंगलियों से तौलिया समेटना" },
    steps: {
      en: ["Sit with your foot on a towel spread on the floor.", "Curl your toes to scrunch the towel towards you.", "Spread it out again and repeat."],
      hi: ["ज़मीन पर फैले तौलिये पर पैर रखकर बैठें।", "पैर की उंगलियाँ मोड़कर तौलिया अपनी ओर समेटें।", "फिर फैलाएँ और दोहराएँ।"],
    },
    dose: dose({ reps: 10, perDay: 2 }),
    frames: [{ pose: a, props: [floor, { type: "line", from: [at(a, "footN")[0] - 6, F - 1], to: [at(a, "footN")[0] + 30, F - 1], style: "towel" }], arrows: [{ from: [at(a, "toeN")[0] + 18, F - 8], to: [at(a, "toeN")[0] + 2, F - 8], bend: 0 }] }],
  });
}
{
  const a = sit(55, { legN: [80, 80, 170] });
  const t = at(a, "toeN");
  ex({
    id: "ankle_circles",
    name: { en: "Ankle circles", hi: "टखना गोल घुमाना" },
    steps: {
      en: ["Sit with the leg straight out in front (or lie down).", "Slowly draw big circles with your foot, moving only the ankle.", "Change direction halfway."],
      hi: ["पैर सामने सीधा करके बैठें (या लेटें)।", "केवल टखना घुमाते हुए पैर से धीरे-धीरे बड़े गोले बनाएँ।", "आधे में दिशा बदलें।"],
    },
    dose: dose({ reps: 10, perDay: 3 }),
    frames: [{ pose: a, props: [floor, { type: "chair", x: 55 }], arrows: [{ from: [t[0] - 4, t[1] - 10], to: [t[0] - 4, t[1] + 8], bend: -0.9 }] }],
  });
}
{
  const p = stand(76, { armN: [60, 80], armF: [55, 78], legF: [12, -75, 15] });
  ex({
    id: "single_leg_balance",
    name: { en: "Balance on one leg", hi: "एक पैर पर संतुलन" },
    steps: {
      en: ["Stand next to a chair or wall for safety.", "Lift one foot and balance on the other.", "Hold as long as you can (up to 30 s). Make it harder by closing your eyes."],
      hi: ["सुरक्षा के लिए कुर्सी या दीवार के पास खड़े हों।", "एक पैर उठाएँ और दूसरे पर संतुलन बनाएँ।", "जितनी देर हो सके रोकें (30 सेकंड तक)। कठिन करने के लिए आँखें बंद करें।"],
    },
    dose: dose({ reps: 5, hold: 30, perDay: 2 }),
    frames: [{ pose: p, props: [floor, { type: "chair", x: 118, facing: -1 }] }],
  });
}

// Elbow
{
  const p = stand(55, { armN: [90, 90, 0], armF: [75, 110] });
  ex({
    id: "wrist_ext_stretch",
    name: { en: "Forearm stretch (wrist bent down)", hi: "बाँह के अगले हिस्से का खिंचाव" },
    steps: {
      en: ["Hold the painful arm straight in front, palm down.", "With the other hand, gently bend the wrist down until you feel a stretch on top of the forearm.", "Hold, then relax."],
      hi: ["दर्द वाला हाथ सामने सीधा रखें, हथेली नीचे।", "दूसरे हाथ से कलाई को धीरे से नीचे मोड़ें, जब तक बाँह के ऊपर खिंचाव न लगे।", "रोकें, फिर ढीला छोड़ें।"],
    },
    dose: dose({ reps: 5, hold: 20, perDay: 3 }),
    frames: [{ pose: p, props: [floor], arrows: [{ from: [at(p, "handN")[0] + 10, at(p, "handN")[1] - 4], to: [at(p, "fingersN")[0] + 6, at(p, "fingersN")[1] + 2], bend: -0.4 }] }],
  });
}
{
  const a = sit(40, { armN: [30, 90, 140] });
  const b = sit(40, { armN: [30, 90, 40] });
  const tbl = { type: "table" as const, x: 58, w: 70, h: 44 };
  ex({
    id: "eccentric_wrist",
    name: { en: "Slow wrist lowering with a weight", hi: "वज़न के साथ कलाई धीरे नीचे लाना" },
    steps: {
      en: ["Sit with the forearm on a table, hand over the edge, palm down, holding a light weight (a 500 ml water bottle).", "Use the other hand to help lift the wrist up.", "Then lower it slowly on its own, counting to 4."],
      hi: ["बाँह मेज़ पर रखें, हाथ किनारे से बाहर, हथेली नीचे, हल्का वज़न पकड़ें (आधा लीटर पानी की बोतल)।", "दूसरे हाथ की मदद से कलाई ऊपर उठाएँ।", "फिर अकेले 4 तक गिनते हुए धीरे से नीचे लाएँ।"],
    },
    dose: dose({ reps: 15, sets: 3, perDay: 1 }),
    caution: { en: "Some ache is expected; it should settle by the next morning.", hi: "थोड़ा दर्द होना सामान्य है; अगली सुबह तक ठीक हो जाना चाहिए।" },
    frames: [
      { pose: a, props: [floor, { type: "chair", x: 40 }, tbl, { type: "weight", at: "fingersN" }] },
      { pose: b, props: [floor, { type: "chair", x: 40 }, tbl, { type: "weight", at: "fingersN" }], arrows: [{ from: [at(a, "fingersN")[0] + 10, at(a, "fingersN")[1]], to: [at(b, "fingersN")[0] + 10, at(b, "fingersN")[1]], bend: -0.3 }] },
    ],
  });
}
{
  const p = sit(45, { armN: [25, 95] });
  ex({
    id: "grip_squeeze",
    name: { en: "Grip squeeze", hi: "मुट्ठी में गेंद दबाना" },
    steps: {
      en: ["Hold a soft ball or a rolled-up towel.", "Squeeze firmly but without pain.", "Hold, then relax your grip."],
      hi: ["नरम गेंद या मुड़ा हुआ तौलिया पकड़ें।", "बिना दर्द के ज़ोर से दबाएँ।", "रोकें, फिर पकड़ ढीली करें।"],
    },
    dose: dose({ reps: 10, hold: 5, perDay: 3 }),
    frames: [{ pose: p, props: [floor, { type: "chair", x: 45 }, { type: "ball", at: "handN", r: 5 }] }],
  });
}

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(EX.map((e) => [e.id, e]));

// ── Protocols ──
export const PROTOCOLS: Protocol[] = [
  {
    id: "knee_oa", version: 1, title: { en: "Knee arthritis", hi: "घुटने का गठिया" },
    icd: ["M17"], intro: { en: "Strong thigh muscles take load off the knee. Do these daily; mild discomfort is fine, sharp pain is not.", hi: "मज़बूत जांघ की मांसपेशियाँ घुटने का बोझ कम करती हैं। रोज़ करें; हल्की तकलीफ़ ठीक है, तेज़ दर्द नहीं।" },
    exercises: ["quad_set", "slr", "seated_knee_ext", "heel_slide", "sit_to_stand", "mini_squat", "calf_raise"],
  },
  {
    id: "acl", version: 1, title: { en: "ACL / knee ligament rehab (early)", hi: "घुटने के लिगामेंट (ACL) का शुरुआती व्यायाम" },
    icd: ["S83.5", "M23.5"], procedures: ["ACL_RECON"],
    intro: { en: "Early phase: get the knee fully straight, wake up the thigh muscle and regain bend. Follow your surgeon's brace and weight-bearing advice.", hi: "शुरुआती चरण: घुटना पूरा सीधा करना, जांघ की मांसपेशी सक्रिय करना और मोड़ वापस लाना। ब्रेस और वज़न डालने के बारे में सर्जन की सलाह मानें।" },
    exercises: ["heel_prop", "quad_set", "slr", "heel_slide", "prone_knee_bend", "ankle_pumps"],
  },
  {
    id: "post_tkr", version: 1, title: { en: "After knee replacement", hi: "घुटना बदलने के बाद" },
    icd: ["Z96.6"], procedures: ["TKR"],
    intro: { en: "Bend and straighten the new knee every day. Use your walker as advised. Ice for 15 minutes after exercise helps swelling.", hi: "नए घुटने को रोज़ मोड़ें और सीधा करें। वॉकर सलाह अनुसार इस्तेमाल करें। व्यायाम के बाद 15 मिनट बर्फ़ से सूजन कम होती है।" },
    exercises: ["ankle_pumps", "quad_set", "slr", "heel_slide", "heel_prop", "seated_knee_ext"],
  },
  {
    id: "post_thr", version: 1, title: { en: "After hip replacement", hi: "कूल्हा बदलने के बाद" },
    icd: [], procedures: ["THR"],
    intro: { en: "Hip precautions for 6 weeks unless told otherwise: don't bend the hip past 90°, don't cross your legs, don't twist on the operated leg.", hi: "6 हफ़्ते तक (जब तक अलग न बताया जाए) सावधानियाँ: कूल्हा 90° से ज़्यादा न मोड़ें, पैर क्रॉस न करें, ऑपरेशन वाले पैर पर न घूमें।" },
    exercises: ["ankle_pumps", "quad_set", "glute_squeeze", "heel_slide", "standing_hip_ext", "standing_march"],
  },
  {
    id: "frozen_shoulder", version: 1, title: { en: "Frozen shoulder", hi: "फ़्रोज़न शोल्डर (कंधे की जकड़न)" },
    icd: ["M75.0"], intro: { en: "Gentle, frequent stretching works better than forcing. Warm the shoulder with a hot pack first.", hi: "ज़ोर लगाने से बेहतर है हल्का और बार-बार खिंचाव। पहले गर्म सेंक से कंधा गर्म करें।" },
    exercises: ["pendulum", "wall_climb", "wand_flexion", "cross_body", "towel_ir"],
  },
  {
    id: "rotator_cuff", version: 1, title: { en: "Rotator cuff / shoulder impingement", hi: "रोटेटर कफ़ / कंधे का दर्द" },
    icd: ["M75.1", "M75.3", "M75.4"], intro: { en: "Strengthen the muscles that steady the shoulder. Keep movements below shoulder height if overhead work hurts.", hi: "कंधे को स्थिर रखने वाली मांसपेशियाँ मज़बूत करें। सिर के ऊपर हाथ ले जाने में दर्द हो तो कंधे की ऊँचाई से नीचे ही करें।" },
    exercises: ["pendulum", "scap_squeeze", "band_row", "wall_pushup", "cross_body"],
  },
  {
    id: "low_back", version: 1, title: { en: "Low back pain", hi: "कमर दर्द" },
    icd: ["M54.5", "M54.4", "M51"], intro: { en: "Keep moving: short walks and these exercises help more than bed rest.", hi: "चलते-फिरते रहें: बिस्तर पर आराम से ज़्यादा थोड़ी सैर और ये व्यायाम मदद करते हैं।" },
    exercises: ["pelvic_tilt", "knee_to_chest", "bridge", "cat_camel", "prone_press_up", "bird_dog"],
  },
  {
    id: "neck", version: 1, title: { en: "Neck pain", hi: "गर्दन दर्द" },
    icd: ["M54.2", "M47.8", "M47.2", "M50"], intro: { en: "Check your posture at the screen and phone. Short, frequent sessions through the day work best.", hi: "स्क्रीन और फ़ोन पर बैठने का ढंग ठीक रखें। दिन भर में छोटे-छोटे सत्र सबसे अच्छे हैं।" },
    exercises: ["chin_tuck", "neck_flexion_stretch", "shoulder_rolls", "scap_squeeze"],
  },
  {
    id: "plantar_fasciitis", version: 1, title: { en: "Heel pain (plantar fasciitis)", hi: "एड़ी का दर्द (प्लांटर फ़ैसाइटिस)" },
    icd: ["M72.2", "M77.3"], intro: { en: "Stretch before the first steps in the morning. Wear cushioned footwear; avoid walking barefoot on hard floors.", hi: "सुबह पहला कदम रखने से पहले खिंचाव करें। गद्देदार चप्पल/जूते पहनें; सख़्त फ़र्श पर नंगे पाँव न चलें।" },
    exercises: ["towel_calf_stretch", "calf_stretch_wall", "foot_roll", "towel_scrunch", "calf_raise"],
  },
  {
    id: "ankle_sprain", version: 1, title: { en: "Ankle sprain", hi: "टखने में मोच" },
    icd: ["S93.4"], intro: { en: "First days: rest, ice, compression and elevation. Then move the ankle and rebuild balance to prevent repeat sprains.", hi: "पहले दिन: आराम, बर्फ़, पट्टी और पैर ऊँचा रखें। फिर टखना हिलाएँ और संतुलन बनाएँ ताकि दोबारा मोच न आए।" },
    exercises: ["ankle_pumps", "ankle_circles", "calf_stretch_wall", "calf_raise", "single_leg_balance"],
  },
  {
    id: "tennis_elbow", version: 1, title: { en: "Tennis elbow", hi: "टेनिस एल्बो (कोहनी का दर्द)" },
    icd: ["M77.1"], intro: { en: "Tendons recover with slow loading over 6–12 weeks. Reduce repeated gripping and lifting with the palm down.", hi: "नस धीरे-धीरे बोझ डालने से 6–12 हफ़्तों में ठीक होती है। हथेली नीचे रखकर बार-बार पकड़ना और उठाना कम करें।" },
    exercises: ["wrist_ext_stretch", "eccentric_wrist", "grip_squeeze"],
  },
];
export const PROTOCOL_BY_ID = Object.fromEntries(PROTOCOLS.map((p) => [p.id, p])) as Record<string, Protocol>;

export const SAFETY_NOTE: Bilingual = {
  en: "Mild stretching discomfort is normal. Stop and call the clinic if you get sharp pain, new swelling, numbness, or pain that is worse the next day.",
  hi: "हल्का खिंचाव महसूस होना सामान्य है। तेज़ दर्द, नई सूजन, सुन्नपन, या अगले दिन ज़्यादा दर्द हो तो रोकें और क्लिनिक को फ़ोन करें।",
};

/** Protocols to suggest for a consult: from diagnoses (ICD prefix) and post-op procedures, most specific first. */
export function suggestProtocols(icdCodes: string[], procedureCodes: string[] = []): Protocol[] {
  const hits = PROTOCOLS.filter(
    (p) => p.icd.some((pre) => icdCodes.some((c) => c.startsWith(pre))) || (p.procedures ?? []).some((pc) => procedureCodes.includes(pc)),
  );
  return hits;
}
