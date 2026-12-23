/** All IRDAI-registered health insurers + major government schemes used in India. */
export const INSURERS = [
  // ── Standalone health insurers ──────────────────────────────
  { key: "STAR_HEALTH",        label: "Star Health and Allied Insurance" },
  { key: "CARE_HEALTH",        label: "Care Health Insurance (Religare)" },
  { key: "NIVA_BUPA",          label: "Niva Bupa Health Insurance (Max Bupa)" },
  { key: "ADITYA_BIRLA",       label: "Aditya Birla Health Insurance" },
  { key: "MANIPAL_CIGNA",      label: "ManipalCigna Health Insurance" },
  { key: "EDELWEISS_HEALTH",   label: "Edelweiss Health Insurance" },
  { key: "GO_DIGIT_HEALTH",    label: "Go Digit Health Insurance" },
  { key: "ACKO_HEALTH",        label: "Acko General Insurance" },
  // ── PSU general insurers ─────────────────────────────────────
  { key: "NEW_INDIA",          label: "New India Assurance" },
  { key: "UNITED_INDIA",       label: "United India Insurance" },
  { key: "NATIONAL_INSURANCE", label: "National Insurance Company" },
  { key: "ORIENTAL",           label: "Oriental Insurance Company" },
  // ── Private general insurers ─────────────────────────────────
  { key: "HDFC_ERGO",          label: "HDFC ERGO General Insurance" },
  { key: "ICICI_LOMBARD",      label: "ICICI Lombard General Insurance" },
  { key: "BAJAJ_ALLIANZ",      label: "Bajaj Allianz General Insurance" },
  { key: "TATA_AIG",           label: "Tata AIG General Insurance" },
  { key: "RELIANCE_HEALTH",    label: "Reliance General Insurance" },
  { key: "SBI_GENERAL",        label: "SBI General Insurance" },
  { key: "FUTURE_GENERALI",    label: "Future Generali India Insurance" },
  { key: "ROYAL_SUNDARAM",     label: "Royal Sundaram General Insurance" },
  { key: "CHOLA_MS",           label: "Cholamandalam MS General Insurance" },
  { key: "UNIVERSAL_SOMPO",    label: "Universal Sompo General Insurance" },
  // ── Government / public schemes ──────────────────────────────
  { key: "PMJAY",              label: "Ayushman Bharat – PM Jan Arogya Yojana (PMJAY)" },
  { key: "CGHS",               label: "Central Government Health Scheme (CGHS)" },
  { key: "ESIC",               label: "Employees' State Insurance (ESIC)" },
  { key: "AGIF",               label: "Army Group Insurance Fund (AGIF)" },
  { key: "STATE_SCHEME",       label: "State Government Health Scheme (CM / Yojana)" },
  { key: "DEFENCE_MED",        label: "Defence Medical Services (Ex-servicemen)" },
  { key: "OTHER",              label: "Other" },
] as const;

export type InsurerKey = typeof INSURERS[number]["key"];

export const INSURER_LABEL: Record<string, string> = Object.fromEntries(
  INSURERS.map((i) => [i.key, i.label])
);

/** IRDAI-registered TPAs operating in India. */
export const TPAS = [
  { key: "DIRECT",         label: "Direct Settlement (no TPA)" },
  { key: "MEDI_ASSIST",    label: "Medi Assist India TPA" },
  { key: "VIDAL_HEALTH",   label: "Vidal Health TPA (formerly TTK)" },
  { key: "HEALTH_INDIA",   label: "Health India TPA Services" },
  { key: "FHPL",           label: "Family Health Plan (FHPL)" },
  { key: "PARAMOUNT",      label: "Paramount Health Services TPA" },
  { key: "RAKSHA",         label: "Raksha Health Insurance TPA" },
  { key: "GENINS",         label: "Genins India TPA" },
  { key: "DEDICATED",      label: "Dedicated Healthcare Services TPA" },
  { key: "MD_INDIA",       label: "MD India Health Insurance TPA" },
  { key: "PARK_MED",       label: "Park Mediclaim TPA" },
  { key: "ANMOL",          label: "Anmol Medicare TPA" },
  { key: "HERITAGE",       label: "Heritage Health TPA" },
  { key: "SAFEWAY",        label: "Safeway Insurance TPA" },
  { key: "ROTHSHIELD",     label: "Rothshield TPA" },
  { key: "E_MEDITEK",      label: "E-Meditek (India) TPA" },
  { key: "GOOD_HEALTH",    label: "Good Health TPA Services" },
  { key: "OTHER",          label: "Other TPA" },
] as const;

export type TpaKey = typeof TPAS[number]["key"];

export const TPA_LABEL: Record<string, string> = Object.fromEntries(
  TPAS.map((t) => [t.key, t.label])
);

export const POLICY_TYPE_LABEL: Record<string, string> = {
  INDIVIDUAL: "Individual",
  FLOATER:    "Family Floater",
  CORPORATE:  "Corporate / Group",
  GOVERNMENT: "Government Scheme",
};
