import re
from dataclasses import dataclass


@dataclass(frozen=True)
class SpecialtyMatch:
    specialty: str
    reason: str
    urgency_hint: str


# Controlled medical specialty taxonomy (independent of LLM)
SPECIALTY_RULES: list[tuple[str, str, list[str]]] = [
    (
        "Neurologist",
        "Evaluates headaches, migraines, dizziness, numbness, tremors, and nerve-related symptoms.",
        ["headache", "migraine", "sir dard", "dizziness", "numbness", "tingling", "memory", "nerve", "tremor"],
    ),
    (
        "Cardiologist",
        "Evaluates heart rhythm, blood pressure, palpitations, and cardiovascular risk.",
        ["palpitation", "blood pressure", "bp", "heart", "heartbeat", "chest discomfort", "cholesterol"],
    ),
    (
        "Dermatologist",
        "Evaluates skin rashes, itching, acne, eczema, fungal infections, and hair/nail concerns.",
        ["skin", "rash", "itching", "khujli", "acne", "pimple", "eczema", "hair fall", "fungal", "allergy"],
    ),
    (
        "Orthopedic Surgeon",
        "Evaluates bone, joint, spine, muscle, ligament, and sports-injury concerns.",
        ["knee", "joint", "back pain", "kamar dard", "fracture", "shoulder", "neck pain", "sprain", "arthritis"],
    ),
    (
        "Gastroenterologist",
        "Evaluates acidity, persistent stomach pain, digestion, liver, and bowel concerns.",
        ["stomach", "pet dard", "acidity", "gas", "bloating", "diarrhea", "constipation", "liver", "indigestion", "nausea"],
    ),
    (
        "Ophthalmologist",
        "Evaluates vision changes, eye irritation, redness, cataract, and eye pain.",
        ["eye", "vision", "blurry", "aankh", "cataract", "red eye", "dry eyes"],
    ),
    (
        "ENT Specialist",
        "Evaluates ear pain, hearing issues, sinus congestion, sore throat, and tonsil concerns.",
        ["ear", "sinus", "throat", "gale mein dard", "tonsil", "blocked nose", "hearing", "vertigo"],
    ),
    (
        "Pulmonologist",
        "Evaluates chronic cough, asthma, wheezing, and respiratory health concerns.",
        ["cough", "khansi", "asthma", "wheezing", "lung", "breathing", "phlegm"],
    ),
    (
        "Gynecologist",
        "Evaluates women's reproductive health, menstrual concerns, and pregnancy care.",
        ["period", "menstrual", "pregnancy", "pcos", "pcod", "pelvic", "gynec"],
    ),
    (
        "Dentist",
        "Evaluates tooth pain, gum bleeding, cavities, sensitivity, and oral care.",
        ["tooth", "daant", "gum", "cavity", "dental", "wisdom tooth", "mouth ulcer"],
    ),
    (
        "Urologist",
        "Evaluates urinary tract concerns, kidney stones, and prostate health.",
        ["urine", "burning urination", "kidney stone", "prostate", "bladder"],
    ),
    (
        "Endocrinologist",
        "Evaluates diabetes, thyroid conditions, hormonal balance, and metabolism.",
        ["thyroid", "diabetes", "sugar", "hormone", "insulin", "fatigue"],
    ),
    (
        "General Physician",
        "A strong starting point for initial evaluation, fever, common infections, or multi-symptom concerns.",
        ["fever", "bukhar", "cold", "weakness", "fatigue", "body ache", "viral", "checkup", "flu"],
    ),
]


def recommend_specialties(text: str, safety_level: str = "NORMAL") -> tuple[list[SpecialtyMatch], list[str]]:
    lowered = text.lower()
    matches: list[SpecialtyMatch] = []
    seen: set[str] = set()

    for specialty, reason, keywords in SPECIALTY_RULES:
        for kw in keywords:
            if re.search(rf"\b{re.escape(kw)}\b", lowered):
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
                reason="A General Physician can perform an initial assessment and direct you to a specialist if needed.",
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
        "How long have you noticed these symptoms?",
        "How severe are they on a scale of mild, moderate, or severe?",
        "Are you experiencing any other symptoms alongside them (such as fever, nausea, or weakness)?",
    ]

    return matches[:3], follow_ups
