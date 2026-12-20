import re
from dataclasses import dataclass


@dataclass(frozen=True)
class SpecialtyMatch:
    specialty: str
    reason: str
    urgency_hint: str


# Controlled medical specialty taxonomy (15 categories, independent of LLM)
SPECIALTY_RULES: list[tuple[str, str, list[str]]] = [
    (
        "Emergency Medicine",
        "Handles urgent, life-threatening, or rapidly worsening medical concerns requiring immediate stabilization.",
        ["emergency", "trauma", "accident", "severe injury", "collapse", "poisoning"],
    ),
    (
        "Neurologist",
        "Evaluates headaches, migraines, dizziness, numbness, tingling, tremors, and nerve-related symptoms.",
        ["headache", "migraine", "sir dard", "सिर दर्द", "dizziness", "chakkar", "numbness", "tingling", "memory", "nerve", "tremor"],
    ),
    (
        "Cardiologist",
        "Evaluates heart rhythm, blood pressure, palpitations, and cardiovascular health.",
        ["palpitation", "blood pressure", "bp", "heart", "heartbeat", "chest discomfort", "cholesterol", "दिल", "ब्लड प्रेशर"],
    ),
    (
        "Dermatologist",
        "Evaluates skin rashes, itching, acne, eczema, fungal infections, and hair/nail concerns.",
        ["skin", "rash", "itching", "khujli", "खुजली", "acne", "pimple", "eczema", "hair fall", "fungal", "skin allergy", "त्वचा"],
    ),
    (
        "Orthopedic Specialist",
        "Evaluates bone, joint, spine, muscle, ligament, and sports-injury concerns.",
        ["knee", "joint", "ghutne", "back pain", "kamar dard", "कमर दर्द", "fracture", "shoulder", "neck pain", "sprain", "arthritis", "orthopedic", "हड्डी", "जोड़ों"],
    ),
    (
        "Gastroenterologist",
        "Evaluates acidity, persistent stomach pain, digestion, liver, and bowel concerns.",
        ["stomach", "abdominal", "pet", "pet dard", "पेट", "acidity", "gas", "bloating", "diarrhea", "constipation", "liver", "indigestion", "nausea"],
    ),
    (
        "Gynecologist",
        "Evaluates women's reproductive health, menstrual concerns, and pregnancy care.",
        ["period", "menstrual", "pregnancy", "pregnant", "pcos", "pcod", "pelvic", "gynec", "gynecologist", "महिला रोग"],
    ),
    (
        "Pediatrician",
        "Evaluates medical concerns, growth, vaccinations, and infections in infants, children, and adolescents.",
        ["child", "kid", "baby", "infant", "toddler", "baccha", "bacche", "pediatric", "बच्चा", "बच्चे"],
    ),
    (
        "Ophthalmologist",
        "Evaluates vision changes, eye irritation, redness, cataract, and eye pain.",
        ["eye", "vision", "blurry", "aankh", "आंख", "cataract", "motiyabind", "red eye", "dry eyes"],
    ),
    (
        "ENT Specialist",
        "Evaluates ear pain, hearing issues, sinus congestion, sore throat, and tonsil concerns.",
        ["ear", "kaan", "sinus", "throat", "gale mein dard", "गले में दर्द", "tonsil", "blocked nose", "hearing", "vertigo"],
    ),
    (
        "Pulmonologist",
        "Evaluates chronic cough, asthma, wheezing, and respiratory health concerns.",
        ["cough", "khansi", "खांसी", "asthma", "wheezing", "lung", "phlegm", "respiratory"],
    ),
    (
        "Dentist",
        "Evaluates tooth pain, gum bleeding, cavities, sensitivity, and oral care.",
        ["tooth", "teeth", "daant", "दांत", "gum", "cavity", "dental", "wisdom tooth", "mouth ulcer"],
    ),
    (
        "Urologist",
        "Evaluates urinary tract concerns, kidney stones, and prostate health.",
        ["urine", "urinary", "burning urination", "kidney stone", "prostate", "bladder", "पेशाब"],
    ),
    (
        "Psychiatrist",
        "Evaluates mental health concerns including persistent anxiety, depression, sleep disturbances, and stress.",
        ["anxiety", "depression", "panic", "stress", "insomnia", "mental health", "mood", "तनाव", "चिंता"],
    ),
    (
        "General Physician",
        "A practical starting point for initial evaluation, fever, common infections, or multi-symptom concerns.",
        ["fever", "bukhar", "बुखार", "cold", "jukham", "weakness", "fatigue", "kamzori", "body ache", "viral", "checkup", "flu", "diabetes", "sugar", "thyroid"],
    ),
]


def recommend_specialties(
    text: str,
    safety_level: str = "NORMAL",
) -> tuple[list[SpecialtyMatch], list[str]]:
    if safety_level == "EMERGENCY":
        return (
            [
                SpecialtyMatch(
                    specialty="Emergency Medicine",
                    reason="Immediate emergency medical evaluation is recommended for potential red-flag symptoms.",
                    urgency_hint="EMERGENCY",
                )
            ],
            [],
        )

    lowered = text.lower()
    matches: list[SpecialtyMatch] = []
    seen: set[str] = set()

    for specialty, reason, keywords in SPECIALTY_RULES:
        for kw in keywords:
            # Handle Devanagari and English boundary matching gracefully
            pattern = re.escape(kw) if any("\u0900" <= ch <= "\u097f" for ch in kw) else rf"\b{re.escape(kw)}\b"
            if re.search(pattern, lowered):
                if specialty not in seen:
                    seen.add(specialty)
                    matches.append(
                        SpecialtyMatch(
                            specialty=specialty,
                            reason=reason,
                            urgency_hint=safety_level,
                        )
                    )
                break

    if not matches:
        matches.append(
            SpecialtyMatch(
                specialty="General Physician",
                reason="A General Physician can perform an initial assessment and help direct you to a specialist if needed.",
                urgency_hint=safety_level,
            )
        )
    elif "General Physician" not in seen and len(matches) < 3:
        matches.append(
            SpecialtyMatch(
                specialty="General Physician",
                reason="Useful for initial primary evaluation and coordinating specialist referrals.",
                urgency_hint=safety_level,
            )
        )

    follow_ups = [
        "How long have you noticed this concern?",
        "Is it mild, moderate, or severe, or accompanied by other symptoms?",
    ]

    return matches[:3], follow_ups
