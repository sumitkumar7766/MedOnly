import type { SafetyLevel, SpecialtySuggestion } from '@medonly/shared-types';

const SPECIALTY_RULES: Array<{ specialty: string; reason: string; keywords: string[] }> = [
  {
    specialty: 'Emergency Medicine',
    reason: 'Handles urgent, life-threatening, or rapidly worsening medical concerns requiring immediate stabilization.',
    keywords: ['emergency', 'trauma', 'accident', 'severe injury', 'collapse', 'poisoning'],
  },
  {
    specialty: 'Neurologist',
    reason: 'Evaluates headaches, migraines, dizziness, numbness, tingling, tremors, and nerve-related symptoms.',
    keywords: ['headache', 'migraine', 'sir dard', 'सिर दर्द', 'dizziness', 'chakkar', 'numbness', 'tingling', 'memory', 'nerve', 'tremor'],
  },
  {
    specialty: 'Cardiologist',
    reason: 'Evaluates heart rhythm, blood pressure, palpitations, and cardiovascular health.',
    keywords: ['palpitation', 'blood pressure', 'bp', 'heart', 'heartbeat', 'chest discomfort', 'cholesterol', 'दिल', 'ब्लड प्रेशर'],
  },
  {
    specialty: 'Dermatologist',
    reason: 'Evaluates skin rashes, itching, acne, eczema, fungal infections, and hair/nail concerns.',
    keywords: ['skin', 'rash', 'itching', 'khujli', 'खुजली', 'acne', 'pimple', 'eczema', 'hair fall', 'fungal', 'skin allergy', 'त्वचा'],
  },
  {
    specialty: 'Orthopedic Specialist',
    reason: 'Evaluates bone, joint, spine, muscle, ligament, and sports-injury concerns.',
    keywords: ['knee', 'joint', 'ghutne', 'back pain', 'kamar dard', 'कमर दर्द', 'fracture', 'shoulder', 'neck pain', 'sprain', 'arthritis', 'orthopedic', 'हड्डी', 'जोड़ों'],
  },
  {
    specialty: 'Gastroenterologist',
    reason: 'Evaluates acidity, persistent stomach pain, digestion, liver, and bowel concerns.',
    keywords: ['stomach', 'abdominal', 'pet', 'pet dard', 'पेट', 'acidity', 'gas', 'bloating', 'diarrhea', 'constipation', 'liver', 'indigestion', 'nausea'],
  },
  {
    specialty: 'Gynecologist',
    reason: "Evaluates women's reproductive health, menstrual concerns, and pregnancy care.",
    keywords: ['period', 'menstrual', 'pregnancy', 'pregnant', 'pcos', 'pcod', 'pelvic', 'gynec', 'gynecologist', 'महिला रोग'],
  },
  {
    specialty: 'Pediatrician',
    reason: 'Evaluates medical concerns, growth, vaccinations, and infections in infants, children, and adolescents.',
    keywords: ['child', 'kid', 'baby', 'infant', 'toddler', 'baccha', 'bacche', 'pediatric', 'बच्चा', 'बच्चे'],
  },
  {
    specialty: 'Ophthalmologist',
    reason: 'Evaluates vision changes, eye irritation, redness, cataract, and eye pain.',
    keywords: ['eye', 'vision', 'blurry', 'aankh', 'आंख', 'cataract', 'motiyabind', 'red eye', 'dry eyes'],
  },
  {
    specialty: 'ENT Specialist',
    reason: 'Evaluates ear pain, hearing issues, sinus congestion, sore throat, and tonsil concerns.',
    keywords: ['ear', 'kaan', 'sinus', 'throat', 'gale mein dard', 'गले में दर्द', 'tonsil', 'blocked nose', 'hearing', 'vertigo'],
  },
  {
    specialty: 'Pulmonologist',
    reason: 'Evaluates chronic cough, asthma, wheezing, and respiratory health concerns.',
    keywords: ['cough', 'khansi', 'खांसी', 'asthma', 'wheezing', 'lung', 'phlegm', 'respiratory'],
  },
  {
    specialty: 'Dentist',
    reason: 'Evaluates tooth pain, gum bleeding, cavities, sensitivity, and oral care.',
    keywords: ['tooth', 'teeth', 'daant', 'दांत', 'gum', 'cavity', 'dental', 'wisdom tooth', 'mouth ulcer'],
  },
  {
    specialty: 'Urologist',
    reason: 'Evaluates urinary tract concerns, kidney stones, and prostate health.',
    keywords: ['urine', 'urinary', 'burning urination', 'kidney stone', 'prostate', 'bladder', 'पेशाब'],
  },
  {
    specialty: 'Psychiatrist',
    reason: 'Evaluates mental health concerns including persistent anxiety, depression, sleep disturbances, and stress.',
    keywords: ['anxiety', 'depression', 'panic', 'stress', 'insomnia', 'mental health', 'mood', 'तनाव', 'चिंता'],
  },
  {
    specialty: 'General Physician',
    reason: 'A practical starting point for initial evaluation, fever, common infections, or multi-symptom concerns.',
    keywords: ['fever', 'bukhar', 'बुखार', 'cold', 'jukham', 'weakness', 'fatigue', 'kamzori', 'body ache', 'viral', 'checkup', 'flu', 'diabetes', 'sugar', 'thyroid'],
  },
];

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function recommendSpecialties(
  text: string,
  safetyLevel: SafetyLevel = 'NORMAL',
): { suggestions: SpecialtySuggestion[]; followUpQuestions: string[] } {
  if (safetyLevel === 'EMERGENCY') {
    return {
      suggestions: [
        {
          specialty: 'Emergency Medicine',
          reason: 'Immediate emergency medical evaluation is recommended for potential red-flag symptoms.',
          urgencyHint: 'EMERGENCY',
        },
      ],
      followUpQuestions: [],
    };
  }

  const lowered = text.toLowerCase();
  const matches: SpecialtySuggestion[] = [];
  const seen = new Set<string>();

  for (const rule of SPECIALTY_RULES) {
    for (const kw of rule.keywords) {
      const hasDevanagari = /[\u0900-\u097F]/.test(kw);
      const rx = hasDevanagari
        ? new RegExp(escapeRx(kw))
        : new RegExp(`\\b${escapeRx(kw)}\\b`);
      if (rx.test(lowered)) {
        if (!seen.has(rule.specialty)) {
          seen.add(rule.specialty);
          matches.push({
            specialty: rule.specialty,
            reason: rule.reason,
            urgencyHint: safetyLevel,
          });
        }
        break;
      }
    }
  }

  if (matches.length === 0) {
    matches.push({
      specialty: 'General Physician',
      reason: 'A General Physician can perform an initial assessment and help direct you to a specialist if needed.',
      urgencyHint: safetyLevel,
    });
  } else if (!seen.has('General Physician') && matches.length < 3) {
    matches.push({
      specialty: 'General Physician',
      reason: 'Useful for initial primary evaluation and coordinating specialist referrals.',
      urgencyHint: safetyLevel,
    });
  }

  return {
    suggestions: matches.slice(0, 3),
    followUpQuestions: [
      'How long have you noticed this concern?',
      'Is it mild, moderate, or severe, or accompanied by other symptoms?',
    ],
  };
}
