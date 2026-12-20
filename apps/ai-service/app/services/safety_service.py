from dataclasses import dataclass
import re


@dataclass(frozen=True)
class SafetyCheckResult:
    level: str  # NORMAL | URGENT | EMERGENCY
    triggered_rules: list[str]
    notice: str | None


EMERGENCY_PATTERNS: list[tuple[str, str]] = [
    ("CHEST_PAIN", r"\b(severe chest pain|chest pain|chest tightness|crushing chest|seene mein dard|chhati mein dard)\b"),
    ("BREATHING_DIFFICULTY", r"\b(can't breathe|cannot breathe|shortness of breath|severe breathing|difficulty breathing|saans lene mein takleef|saans nahi aa)\b"),
    ("STROKE_SIGNS", r"\b(stroke|face drooping|slurred speech|sudden numbness|sudden weakness on one side|ek taraf kamzori)\b"),
    ("UNCONSCIOUSNESS", r"\b(unconscious|passed out|unresponsive|behosh|not waking up)\b"),
    ("UNCONTROLLED_BLEEDING", r"\b(uncontrolled bleeding|heavy bleeding|won't stop bleeding|bahut khoon|bleeding heavily)\b"),
    ("SUICIDAL_CRISIS", r"\b(suicidal|want to die|kill myself|self[- ]harm|end my life)\b"),
    ("SEIZURE", r"\b(seizure|convulsion|fits right now|mirgi ka daura)\b"),
    ("SEVERE_ALLERGY", r"\b(anaphylaxis|swelling of throat|tongue swelling|allergic reaction breathing)\b"),
]

URGENT_PATTERNS: list[tuple[str, str]] = [
    ("HIGH_FEVER", r"\b(high fever|104|103 fever|tez bukhar)\b"),
    ("PERSISTENT_VOMITING", r"\b(blood in vomit|coughing blood|khoon ki ulti|blood in stool)\b"),
    ("SUDDEN_VISION_LOSS", r"\b(sudden vision loss|lost vision|cannot see suddenly)\b"),
    ("HEAD_INJURY", r"\b(severe head injury|head trauma|hit my head hard)\b"),
]


def evaluate_safety(text: str) -> SafetyCheckResult:
    normalized = text.lower().strip()
    emergency_hits = [
        rule_id for rule_id, pattern in EMERGENCY_PATTERNS if re.search(pattern, normalized)
    ]
    if emergency_hits:
        return SafetyCheckResult(
            level="EMERGENCY",
            triggered_rules=emergency_hits,
            notice=(
                "These symptoms may indicate a medical emergency. Please seek immediate "
                "emergency medical care or call local emergency services (in India: 108 or 112) "
                "rather than relying on this chat assistant."
            ),
        )

    urgent_hits = [
        rule_id for rule_id, pattern in URGENT_PATTERNS if re.search(pattern, normalized)
    ]
    if urgent_hits:
        return SafetyCheckResult(
            level="URGENT",
            triggered_rules=urgent_hits,
            notice=(
                "These symptoms warrant prompt evaluation by a qualified doctor or urgent care "
                "clinic today. If symptoms worsen rapidly, seek emergency care immediately (108/112)."
            ),
        )

    return SafetyCheckResult(level="NORMAL", triggered_rules=[], notice=None)
