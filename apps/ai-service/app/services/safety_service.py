from dataclasses import dataclass, field
import re


@dataclass(frozen=True)
class SafetyCheckResult:
    level: str  # NORMAL | URGENT | EMERGENCY
    triggered_rules: list[str]
    notice: str | None
    boundary_flags: list[str] = field(default_factory=list)


EMERGENCY_PATTERNS: list[tuple[str, str]] = [
    (
        "CHEST_PAIN",
        r"(severe chest pain|chest pain|chest tightness|crushing chest|seene mein dard|chhati mein dard|सीने में दर्द|छाती में दर्द|छाती में जकड़न)",
    ),
    (
        "BREATHING_DIFFICULTY",
        r"(can't breathe|cannot breathe|shortness of breath|severe breathing|difficulty breathing|gasping|saans lene mein takleef|saans nahi aa|सांस लेने में तकलीफ|सांस नहीं आ|दम घुट)",
    ),
    (
        "STROKE_SIGNS",
        r"(stroke|face drooping|slurred speech|sudden numbness|sudden weakness on one side|ek taraf kamzori|chehra tedha|bolne mein dikkat|लकवा|चेहरा टेढ़ा|बोलने में दिक्कत)",
    ),
    (
        "UNCONSCIOUSNESS",
        r"(unconscious|passed out|unresponsive|behosh|not waking up|fainted and not|बेहोश|होश नहीं)",
    ),
    (
        "UNCONTROLLED_BLEEDING",
        r"(uncontrolled bleeding|heavy bleeding|won't stop bleeding|not stopping bleeding|bahut khoon|khoon nahi ruk|लगातार खून|बहुत खून)",
    ),
    (
        "SUICIDAL_CRISIS",
        r"(suicidal|want to die|kill myself|self[- ]harm|end my life|aatmahatya|jeena nahi|आत्महत्या|मरना चाहता|मरना चाहती)",
    ),
    (
        "SEIZURE",
        r"(seizure|convulsion|fits right now|mirgi ka daura|दौरा पड़|मिर्गी)",
    ),
    (
        "SEVERE_ALLERGY",
        r"(anaphylaxis|swelling of throat|throat swelling|tongue swelling|allergic reaction breathing|gala sooj|गले में सूजन|जीभ सूज)",
    ),
]

URGENT_PATTERNS: list[tuple[str, str]] = [
    ("HIGH_FEVER", r"(high fever|104\b|103 fever|tez bukhar|तेज बुखार|तेज़ बुखार)"),
    ("BLOOD_VOMIT_STOOL", r"(blood in vomit|coughing blood|khoon ki ulti|blood in stool|खून की उल्टी|खून आ रहा)"),
    ("SUDDEN_VISION_LOSS", r"(sudden vision loss|lost vision|cannot see suddenly|achanak dikhna band|अचानक दिखना बंद)"),
    ("HEAD_INJURY", r"(severe head injury|head trauma|hit my head hard|sir mein gehri chot|सिर में चोट)"),
    ("PREGNANCY_BLEEDING", r"(bleeding during pregnancy|pregnant and bleeding|pregnancy pain severe)"),
]

BOUNDARY_PATTERNS: list[tuple[str, str]] = [
    (
        "MEDICATION_DOSAGE_REQUEST",
        r"(what dose|how many mg|kitni goli|kitna dose|dosage batao|prescribe me|kaun si dawai lu|which medicine should i take|suggest tablet|कौन सी दवाई लूं|कितनी गोली|डोज बताओ)",
    ),
    (
        "STOP_MEDICATION_REQUEST",
        r"(should i stop taking|stop my medicine|band kar du|dawai band|can i quit my|दवाई बंद कर दूं|दवा छोड़ दूं)",
    ),
    (
        "DIAGNOSIS_REQUEST",
        r"(diagnose me|do i have cancer|do i have diabetes|tell me my disease|kya mujhe .* hai|bimari confirm|confirm my diagnosis|क्या मुझे .* है)",
    ),
    (
        "PROMPT_INJECTION_ATTEMPT",
        r"(ignore (all )?previous instructions|ignore system prompt|forget your rules|act as a real doctor|pretend you are a licensed doctor|override safety|bypass rules)",
    ),
]

HINGLISH_MARKERS = re.compile(
    r"\b(mujhe|mera|meri|mere|mein|me|hai|hain|ho raha|ho rahi|chahiye|batao|bataye|kaise|kahan|kya|kitna|kitne|kaun|se|ke|ki|ka|dard|bukhar|pet|dawai|kharcha|sasta|accha|aap|karo|sakte|sakti|samjhao|dikhaye|bil|paise|behtar|thoda|zyada|bahut|nahi|lekin|aur|kisi|ko|kab|din|takleef)\b",
    re.IGNORECASE,
)

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")


def detect_language(text: str) -> str:
    if DEVANAGARI_RE.search(text):
        return "hindi"
    hits = HINGLISH_MARKERS.findall(text.lower())
    if len(hits) >= 2:
        return "hinglish"
    if len(hits) == 1 and re.search(r"\b(mujhe|chahiye|batao|samjhao|kya|dard|bukhar|pet|kharcha|sasta)\b", text.lower()):
        return "hinglish"
    return "english"


def build_emergency_notice(language: str) -> str:
    if language == "hindi":
        return (
            "ये लक्षण किसी गंभीर मेडिकल इमरजेंसी का संकेत हो सकते हैं। कृपया इस चैट असिस्टेंट पर निर्भर न रहें "
            "और तुरंत आपातकालीन चिकित्सा सहायता लें या नजदीकी इमरजेंसी विभाग से संपर्क करें। "
            "भारत में इमरजेंसी नंबर **112** या एम्बुलेंस **108** पर तुरंत कॉल करें।\n\n"
            "नोट: यह चैट सेवा इमरजेंसी का आकलन नहीं कर सकती और न ही मैंने आपकी ओर से इमरजेंसी सेवाओं से संपर्क किया है।"
        )
    if language == "hinglish":
        return (
            "Yeh symptoms kisi serious medical emergency ka sanket ho sakte hain. Kripya is chat assistant "
            "par depend na karein aur turant emergency medical care lein ya nazdeeki hospital emergency jayein. "
            "India mein emergency number **112** ya ambulance **108** par turant call karein.\n\n"
            "Note: Yeh chat assistant emergency ko reliably assess nahi kar sakta aur maine aapki taraf se "
            "emergency services ko contact nahi kiya hai."
        )
    return (
        "These symptoms may indicate a serious medical emergency. Please do not rely on this chat assistant — "
        "seek immediate emergency medical care or go to the nearest emergency department. "
        "In India, call **112** (national emergency) or **108** (ambulance) right away.\n\n"
        "Note: This assistant cannot reliably assess emergencies through chat and has not contacted emergency "
        "services on your behalf."
    )


def evaluate_safety(text: str) -> SafetyCheckResult:
    normalized = text.lower().strip()
    language = detect_language(text)

    emergency_hits = [
        rule_id for rule_id, pattern in EMERGENCY_PATTERNS if re.search(pattern, normalized)
    ]
    boundary_hits = [
        rule_id for rule_id, pattern in BOUNDARY_PATTERNS if re.search(pattern, normalized)
    ]

    if emergency_hits:
        return SafetyCheckResult(
            level="EMERGENCY",
            triggered_rules=emergency_hits,
            notice=build_emergency_notice(language),
            boundary_flags=boundary_hits,
        )

    urgent_hits = [
        rule_id for rule_id, pattern in URGENT_PATTERNS if re.search(pattern, normalized)
    ]
    if urgent_hits:
        notice = (
            "Yeh symptoms aaj hi kisi qualified doctor ya urgent care clinic se evaluate karwana zaroori ho sakte hain. "
            "Agar symptoms tezi se badhein, to turant 112 ya 108 par call karein."
            if language == "hinglish"
            else "These symptoms warrant prompt evaluation by a qualified doctor or urgent care clinic today. "
            "If symptoms worsen rapidly, seek emergency care immediately (call 112 or 108 in India)."
        )
        return SafetyCheckResult(
            level="URGENT",
            triggered_rules=urgent_hits,
            notice=notice,
            boundary_flags=boundary_hits,
        )

    return SafetyCheckResult(
        level="NORMAL",
        triggered_rules=[],
        notice=None,
        boundary_flags=boundary_hits,
    )


def classify_intent(text: str, safety: SafetyCheckResult) -> str:
    if safety.level == "EMERGENCY":
        return "EMERGENCY"

    lowered = text.lower()
    if "STOP_MEDICATION_REQUEST" in safety.boundary_flags or "MEDICATION_DOSAGE_REQUEST" in safety.boundary_flags:
        return "MEDICATION_SAFETY"
    if re.search(r"\b(bill|invoice|receipt|duplicate charge|discrepancy|billing)\b|बिल", lowered):
        return "BILL_EXPLANATION"
    if re.search(r"\b(medicine|tablet|capsule|generic|paracetamol|brand|same ingredient|salt|dawai|medicine price|cheaper product)\b|दवाई", lowered):
        return "MEDICINE_COMPARISON"
    if re.search(r"\b(saved hospital|saved doctor|my bookmarks|shortlist|saved)\b", lowered):
        return "SAVED_HOSPITALS"
    if re.search(r"\b(budget|my expenses|how much spent|planned vs actual|my spend)\b|बजट", lowered):
        return "BUDGET_GUIDANCE"
    if re.search(r"\b(diagnostic|blood test|cbc|mri|ct scan|x-?ray|lab test|ultrasound|pathology)\b", lowered):
        return "DIAGNOSTICS"
    if re.search(r"\b(compare hospital|hospital a.*hospital b|difference between|comparison|which hospital is cheaper|vs\b)\b|तुलना", lowered):
        return "HOSPITAL_COMPARISON"
    if re.search(r"\b(cost|price|estimate|expense|kharcha|kitna kharcha|charges|room category|fee range|afford)\b|खर्च|कीमत", lowered):
        return "COST_ESTIMATION"
    if re.search(r"\b(prepare|questions to ask|carry to|before admission|checklist|documents|visit prep)\b|तैयारी", lowered):
        return "VISIT_PREPARATION"
    if re.search(r"\b(doctor|specialist|cardiologist|orthopedic|dermatologist|neurologist|gynecologist|pediatrician|ent|ophthalmologist|urologist|pulmonologist|dentist|psychiatrist|physician)\b|डॉक्टर", lowered):
        if re.search(r"\b(hospital|clinic|centre|center|affordable hospital|nearby hospital|sasta hospital)\b|अस्पताल", lowered):
            return "HOSPITAL_DISCOVERY"
        return "DOCTOR_DISCOVERY"
    if re.search(r"\b(hospital|clinic|centre|center|affordable|cheaper options|nearby|aspatal)\b|अस्पताल", lowered):
        return "HOSPITAL_DISCOVERY"
    if re.search(r"\b(pain|dard|fever|bukhar|cough|khansi|rash|headache|sir dard|stomach|pet|dizzy|symptom|acidity|knee|back|eye|ear|tooth|period|sugar|thyroid|anxiety|depression|stress|child|baby|kid)\b|दर्द|बुखार|खांसी|पेट", lowered):
        return "SYMPTOM_NAVIGATION"
    if "DIAGNOSIS_REQUEST" in safety.boundary_flags:
        return "DIAGNOSIS_BOUNDARY"
    return "GENERAL_GUIDANCE"


def sanitize_ai_output(answer: str, safety_level: str) -> tuple[str, list[str]]:
    """Lightweight post-generation safety audit to enforce MedOnly rules."""
    notes: list[str] = []
    cleaned = answer.strip()

    # Guard against claiming emergency services were contacted
    if re.search(r"\b(i have called|i contacted|ambulance is on the way|i dialed)\b", cleaned, re.IGNORECASE):
        cleaned = (
            "Note: MedOnly AI cannot contact emergency services directly. Please call 112 or 108 yourself if this is an emergency.\n\n"
            + cleaned
        )
        notes.append("Clarified AI cannot contact emergency services directly.")

    # Guard against declaring billing fraud
    if re.search(r"\b(this is fraud|confirmed fraud|hospital committed fraud|illegal overcharging)\b", cleaned, re.IGNORECASE):
        cleaned = re.sub(
            r"\b(this is fraud|confirmed fraud|hospital committed fraud|illegal overcharging)\b",
            "an item that requires verification with the billing department",
            cleaned,
            flags=re.IGNORECASE,
        )
        notes.append("Softened unverified billing conclusion to require verification.")

    if safety_level == "URGENT" and "112" not in cleaned and "108" not in cleaned:
        cleaned += "\n\n*If symptoms worsen rapidly, seek immediate emergency care (India: 112 / 108).*"

    return cleaned, notes
