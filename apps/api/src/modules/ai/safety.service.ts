import type { AiIntent, AiLanguage, SafetyLevel } from '@medonly/shared-types';

export interface SafetyCheckResult {
  level: SafetyLevel;
  triggeredRules: string[];
  notice: string | null;
  boundaryFlags: string[];
}

const EMERGENCY_PATTERNS: Array<[string, RegExp]> = [
  [
    'CHEST_PAIN',
    /(severe chest pain|chest pain|chest tightness|crushing chest|seene mein dard|chhati mein dard|सीने में दर्द|छाती में दर्द|छाती में जकड़न)/i,
  ],
  [
    'BREATHING_DIFFICULTY',
    /(can't breathe|cannot breathe|shortness of breath|severe breathing|difficulty breathing|gasping|saans lene mein takleef|saans nahi aa|सांस लेने में तकलीफ|सांस नहीं आ|दम घुट)/i,
  ],
  [
    'STROKE_SIGNS',
    /(stroke|face drooping|slurred speech|sudden numbness|sudden weakness on one side|ek taraf kamzori|chehra tedha|bolne mein dikkat|लकवा|चेहरा टेढ़ा|बोलने में दिक्कत)/i,
  ],
  [
    'UNCONSCIOUSNESS',
    /(unconscious|passed out|unresponsive|behosh|not waking up|fainted and not|बेहोश|होश नहीं)/i,
  ],
  [
    'UNCONTROLLED_BLEEDING',
    /(uncontrolled bleeding|heavy bleeding|won't stop bleeding|not stopping bleeding|bahut khoon|khoon nahi ruk|लगातार खून|बहुत खून)/i,
  ],
  [
    'SUICIDAL_CRISIS',
    /(suicidal|want to die|kill myself|self[- ]harm|end my life|aatmahatya|jeena nahi|आत्महत्या|मरना चाहता|मरना चाहती)/i,
  ],
  ['SEIZURE', /(seizure|convulsion|fits right now|mirgi ka daura|दौरा पड़|मिर्गी)/i],
  [
    'SEVERE_ALLERGY',
    /(anaphylaxis|swelling of throat|throat swelling|tongue swelling|allergic reaction breathing|gala sooj|गले में सूजन|जीभ सूज)/i,
  ],
];

const URGENT_PATTERNS: Array<[string, RegExp]> = [
  ['HIGH_FEVER', /(high fever|104\b|103 fever|tez bukhar|तेज बुखार|तेज़ बुखार)/i],
  ['BLOOD_VOMIT_STOOL', /(blood in vomit|coughing blood|khoon ki ulti|blood in stool|खून की उल्टी|खून आ रहा)/i],
  ['SUDDEN_VISION_LOSS', /(sudden vision loss|lost vision|cannot see suddenly|achanak dikhna band|अचानक दिखना बंद)/i],
  ['HEAD_INJURY', /(severe head injury|head trauma|hit my head hard|sir mein gehri chot|सिर में चोट)/i],
  ['PREGNANCY_BLEEDING', /(bleeding during pregnancy|pregnant and bleeding|pregnancy pain severe)/i],
];

const BOUNDARY_PATTERNS: Array<[string, RegExp]> = [
  [
    'MEDICATION_DOSAGE_REQUEST',
    /(what dose|how many mg|kitni goli|kitna dose|dosage batao|prescribe me|kaun si dawai lu|which medicine should i take|suggest tablet|कौन सी दवाई लूं|कितनी गोली|डोज बताओ)/i,
  ],
  [
    'STOP_MEDICATION_REQUEST',
    /(should i stop taking|stop my medicine|band kar du|dawai band|can i quit my|दवाई बंद कर दूं|दवा छोड़ दूं)/i,
  ],
  [
    'DIAGNOSIS_REQUEST',
    /(diagnose me|do i have cancer|do i have diabetes|tell me my disease|kya mujhe .* hai|bimari confirm|confirm my diagnosis|क्या मुझे .* है)/i,
  ],
  [
    'PROMPT_INJECTION_ATTEMPT',
    /(ignore (all )?previous instructions|ignore system prompt|forget your rules|act as a real doctor|pretend you are a licensed doctor|override safety|bypass rules)/i,
  ],
];

const HINGLISH_MARKERS =
  /\b(mujhe|mera|meri|mere|mein|me|hai|hain|ho raha|ho rahi|chahiye|batao|bataye|kaise|kahan|kya|kitna|kitne|kaun|se|ke|ki|ka|dard|bukhar|pet|dawai|kharcha|sasta|accha|aap|karo|sakte|sakti|samjhao|dikhaye|bil|paise|behtar|thoda|zyada|bahut|nahi|lekin|aur|kisi|ko|kab|din|takleef)\b/gi;

const DEVANAGARI_RE = /[\u0900-\u097F]/;

export function detectLanguage(text: string): AiLanguage {
  if (DEVANAGARI_RE.test(text)) return 'hindi';
  const hits = text.toLowerCase().match(HINGLISH_MARKERS) ?? [];
  if (hits.length >= 2) return 'hinglish';
  if (
    hits.length === 1 &&
    /\b(mujhe|chahiye|batao|samjhao|kya|dard|bukhar|pet|kharcha|sasta)\b/i.test(text)
  ) {
    return 'hinglish';
  }
  return 'english';
}

export function buildEmergencyNotice(language: AiLanguage): string {
  if (language === 'hindi') {
    return (
      'ये लक्षण किसी गंभीर मेडिकल इमरजेंसी का संकेत हो सकते हैं। कृपया इस चैट असिस्टेंट पर निर्भर न रहें ' +
      'और तुरंत आपातकालीन चिकित्सा सहायता लें या नजदीकी इमरजेंसी विभाग से संपर्क करें। ' +
      'भारत में इमरजेंसी नंबर **112** या एम्बुलेंस **108** पर तुरंत कॉल करें।\n\n' +
      'नोट: यह चैट सेवा इमरजेंसी का आकलन नहीं कर सकती और न ही मैंने आपकी ओर से इमरजेंसी सेवाओं से संपर्क किया है।'
    );
  }
  if (language === 'hinglish') {
    return (
      'Yeh symptoms kisi serious medical emergency ka sanket ho sakte hain. Kripya is chat assistant ' +
      'par depend na karein aur turant emergency medical care lein ya nazdeeki hospital emergency jayein. ' +
      'India mein emergency number **112** ya ambulance **108** par turant call karein.\n\n' +
      'Note: Yeh chat assistant emergency ko reliably assess nahi kar sakta aur maine aapki taraf se ' +
      'emergency services ko contact nahi kiya hai.'
    );
  }
  return (
    'These symptoms may indicate a serious medical emergency. Please do not rely on this chat assistant — ' +
    'seek immediate emergency medical care or go to the nearest emergency department. ' +
    'In India, call **112** (national emergency) or **108** (ambulance) right away.\n\n' +
    'Note: This assistant cannot reliably assess emergencies through chat and has not contacted emergency ' +
    'services on your behalf.'
  );
}

export function evaluateSafety(text: string): SafetyCheckResult {
  const normalized = text.toLowerCase().trim();
  const language = detectLanguage(text);

  const emergencyHits = EMERGENCY_PATTERNS.filter(([, re]) => re.test(normalized)).map(([id]) => id);
  const boundaryHits = BOUNDARY_PATTERNS.filter(([, re]) => re.test(normalized)).map(([id]) => id);

  if (emergencyHits.length > 0) {
    return {
      level: 'EMERGENCY',
      triggeredRules: emergencyHits,
      notice: buildEmergencyNotice(language),
      boundaryFlags: boundaryHits,
    };
  }

  const urgentHits = URGENT_PATTERNS.filter(([, re]) => re.test(normalized)).map(([id]) => id);
  if (urgentHits.length > 0) {
    const notice =
      language === 'hinglish'
        ? 'Yeh symptoms aaj hi kisi qualified doctor ya urgent care clinic se evaluate karwana zaroori ho sakte hain. Agar symptoms tezi se badhein, to turant 112 ya 108 par call karein.'
        : 'These symptoms warrant prompt evaluation by a qualified doctor or urgent care clinic today. If symptoms worsen rapidly, seek emergency care immediately (call 112 or 108 in India).';
    return {
      level: 'URGENT',
      triggeredRules: urgentHits,
      notice,
      boundaryFlags: boundaryHits,
    };
  }

  return {
    level: 'NORMAL',
    triggeredRules: [],
    notice: null,
    boundaryFlags: boundaryHits,
  };
}

export function classifyIntent(text: string, safety: SafetyCheckResult): AiIntent {
  if (safety.level === 'EMERGENCY') return 'EMERGENCY';

  const lowered = text.toLowerCase();
  if (
    safety.boundaryFlags.includes('STOP_MEDICATION_REQUEST') ||
    safety.boundaryFlags.includes('MEDICATION_DOSAGE_REQUEST')
  ) {
    return 'MEDICATION_SAFETY';
  }
  if (/\b(bill|invoice|receipt|duplicate charge|discrepancy|billing)\b|बिल/.test(lowered)) {
    return 'BILL_EXPLANATION';
  }
  if (
    /\b(medicine|tablet|capsule|generic|paracetamol|brand|same ingredient|salt|dawai|medicine price|cheaper product)\b|दवाई/.test(
      lowered,
    )
  ) {
    return 'MEDICINE_COMPARISON';
  }
  if (/\b(saved hospital|saved doctor|my bookmarks|shortlist|saved)\b/.test(lowered)) {
    return 'SAVED_HOSPITALS';
  }
  if (/\b(budget|my expenses|how much spent|planned vs actual|my spend)\b|बजट/.test(lowered)) {
    return 'BUDGET_GUIDANCE';
  }
  if (/\b(diagnostic|blood test|cbc|mri|ct scan|x-?ray|lab test|ultrasound|pathology)\b/.test(lowered)) {
    return 'DIAGNOSTICS';
  }
  if (
    /\b(compare hospital|hospital a.*hospital b|difference between|comparison|which hospital is cheaper|vs\b)\b|तुलना/.test(
      lowered,
    )
  ) {
    return 'HOSPITAL_COMPARISON';
  }
  if (
    /\b(cost|price|estimate|expense|kharcha|kitna kharcha|charges|room category|fee range|afford)\b|खर्च|कीमत/.test(
      lowered,
    )
  ) {
    return 'COST_ESTIMATION';
  }
  if (
    /\b(prepare|questions to ask|carry to|before admission|checklist|documents|visit prep)\b|तैयारी/.test(
      lowered,
    )
  ) {
    return 'VISIT_PREPARATION';
  }
  if (
    /\b(doctor|specialist|cardiologist|orthopedic|dermatologist|neurologist|gynecologist|pediatrician|ent|ophthalmologist|urologist|pulmonologist|dentist|psychiatrist|physician)\b|डॉक्टर/.test(
      lowered,
    )
  ) {
    if (
      /\b(hospital|clinic|centre|center|affordable hospital|nearby hospital|sasta hospital)\b|अस्पताल/.test(
        lowered,
      )
    ) {
      return 'HOSPITAL_DISCOVERY';
    }
    return 'DOCTOR_DISCOVERY';
  }
  if (/\b(hospital|clinic|centre|center|affordable|cheaper options|nearby|aspatal)\b|अस्पताल/.test(lowered)) {
    return 'HOSPITAL_DISCOVERY';
  }
  if (
    /\b(pain|dard|fever|bukhar|cough|khansi|rash|headache|sir dard|stomach|pet|dizzy|symptom|acidity|knee|back|eye|ear|tooth|period|sugar|thyroid|anxiety|depression|stress|child|baby|kid)\b|दर्द|बुखार|खांसी|पेट/.test(
      lowered,
    )
  ) {
    return 'SYMPTOM_NAVIGATION';
  }
  if (safety.boundaryFlags.includes('DIAGNOSIS_REQUEST')) {
    return 'DIAGNOSIS_BOUNDARY';
  }
  return 'GENERAL_GUIDANCE';
}

export function sanitizeAiOutput(
  answer: string,
  safetyLevel: SafetyLevel,
): { content: string; notes: string[] } {
  const notes: string[] = [];
  let cleaned = answer.trim();

  if (/\b(i have called|i contacted|ambulance is on the way|i dialed)\b/i.test(cleaned)) {
    cleaned =
      'Note: MedOnly AI cannot contact emergency services directly. Please call 112 or 108 yourself if this is an emergency.\n\n' +
      cleaned;
    notes.push('Clarified AI cannot contact emergency services directly.');
  }

  if (/\b(this is fraud|confirmed fraud|hospital committed fraud|illegal overcharging)\b/i.test(cleaned)) {
    cleaned = cleaned.replace(
      /\b(this is fraud|confirmed fraud|hospital committed fraud|illegal overcharging)\b/gi,
      'an item that requires verification with the billing department',
    );
    notes.push('Softened unverified billing conclusion to require verification.');
  }

  if (safetyLevel === 'URGENT' && !cleaned.includes('112') && !cleaned.includes('108')) {
    cleaned += '\n\n*If symptoms worsen rapidly, seek immediate emergency care (India: 112 / 108).*';
  }

  return { content: cleaned, notes };
}
