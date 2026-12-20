import re
from typing import Any
from app.services.safety_service import SafetyCheckResult
from app.services.specialty_service import SpecialtyMatch

KNOWN_CITIES = [
    "Indore",
    "Bhopal",
    "Mumbai",
    "Delhi",
    "New Delhi",
    "Pune",
    "Bengaluru",
    "Bangalore",
    "Hyderabad",
    "Chennai",
    "Kolkata",
    "Jaipur",
    "Ahmedabad",
    "Surat",
    "Lucknow",
    "Nagpur",
    "Ujjain",
    "Jabalpur",
    "Gwalior",
    "Chandigarh",
    "Kochi",
    "Noida",
    "Gurgaon",
    "Gurugram",
]

ROOM_PATTERNS: list[tuple[str, str]] = [
    ("GENERAL_WARD", r"\b(general ward|general bed|gen ward)\b"),
    ("SHARED_ROOM", r"\b(shared|twin sharing|semi[- ]private)\b"),
    ("PRIVATE_ROOM", r"\b(private room|single room|private)\b"),
    ("DELUXE_ROOM", r"\b(deluxe|suite)\b"),
    ("ICU", r"\b(icu|intensive care)\b"),
]

TREATMENT_KEYWORDS = [
    ("Cataract", r"\b(cataract|motiyabind|मोतियाबिंद)\b"),
    ("Knee Replacement", r"\b(knee replacement|tkr|knee surgery|ghutne ka operation)\b"),
    ("Angioplasty", r"\b(angioplasty|stent|heart surgery)\b"),
    ("Gallbladder", r"\b(gallbladder|gall stone|laparoscopic cholecystectomy|pittashay)\b"),
    ("Appendectomy", r"\b(appendix|appendectomy)\b"),
    ("Delivery", r"\b(delivery|c-section|cesarean|normal delivery|maternity)\b"),
    ("Hernia", r"\b(hernia)\b"),
    ("MRI", r"\b(mri|mri scan)\b"),
    ("CT Scan", r"\b(ct scan|ct)\b"),
    ("CBC", r"\b(cbc|blood count|complete blood count)\b"),
]

HOSPITAL_TYPE_PATTERNS: list[tuple[str, str]] = [
    ("GOVERNMENT", r"\b(government|govt|sarkari|सरकारी)\b"),
    ("TRUST_CHARITABLE", r"\b(trust|charitable|ngo)\b"),
    ("PRIVATE", r"\b(private|corporate)\b"),
]

APPROVED_TOOL_NAMES = [
    "search_hospitals",
    "get_hospital_details",
    "search_doctors",
    "search_specialties",
    "estimate_treatment_cost",
    "compare_hospital_costs",
    "search_diagnostic_prices",
    "get_bill_analysis",
    "search_medicine",
    "compare_medicine_prices",
    "get_patient_saved_hospitals",
    "get_healthcare_budget_summary",
]


def extract_context_updates(
    message: str,
    existing_context: dict[str, Any] | None,
    intent: str,
    language: str,
    matches: list[SpecialtyMatch],
) -> dict[str, Any]:
    ctx: dict[str, Any] = dict(existing_context or {})
    lowered = message.lower()

    # City extraction
    for city in KNOWN_CITIES:
        if re.search(rf"\b{re.escape(city.lower())}\b", lowered):
            ctx["city"] = "Bengaluru" if city.lower() == "bangalore" else city
            break

    # PIN code extraction (6 digits in India)
    pin_match = re.search(r"\b([1-9][0-9]{5})\b", message)
    if pin_match:
        ctx["pincode"] = pin_match.group(1)

    # Specialty extraction (only update if explicitly symptom/doctor/hospital matched, never clobber on follow-up like "cheaper options")
    if matches and matches[0].specialty != "General Physician":
        ctx["specialty"] = matches[0].specialty
    elif re.search(r"\b(general physician|general medicine|physician)\b", lowered):
        ctx["specialty"] = "General Physician"

    # Treatment extraction
    for label, pat in TREATMENT_KEYWORDS:
        if re.search(pat, lowered):
            ctx["treatment"] = label
            break

    # Room category extraction
    for room, pat in ROOM_PATTERNS:
        if re.search(pat, lowered):
            ctx["roomCategory"] = room
            break

    # Hospital type extraction
    for htype, pat in HOSPITAL_TYPE_PATTERNS:
        if re.search(pat, lowered):
            ctx["hospitalType"] = htype
            break

    # Budget extraction (e.g., "under 50000", "budget 1 lakh", "50k")
    lakh_match = re.search(r"(?:under|budget|below|max|within|₹|rs\.?)\s*(\d+(?:\.\d+)?)\s*(?:lakh|lac)\b", lowered)
    if lakh_match:
        ctx["budgetMax"] = int(float(lakh_match.group(1)) * 100000)
    else:
        k_match = re.search(r"(?:under|budget|below|max|within|₹|rs\.?)\s*(\d+(?:\.\d+)?)\s*k\b", lowered)
        if k_match:
            ctx["budgetMax"] = int(float(k_match.group(1)) * 1000)
        else:
            num_match = re.search(r"(?:under|budget|below|max|within|₹|rs\.?)\s*(\d{4,7})\b", lowered)
            if num_match:
                ctx["budgetMax"] = int(num_match.group(1))

    ctx["language"] = language
    ctx["lastIntent"] = intent
    return ctx


def plan_approved_tools(
    message: str,
    intent: str,
    context: dict[str, Any],
) -> list[dict[str, Any]]:
    """Return a bounded list of approved backend tools with validated args."""
    tools: list[dict[str, Any]] = []
    city = context.get("city")
    specialty = context.get("specialty")
    treatment = context.get("treatment")
    room_category = context.get("roomCategory") or "PRIVATE_ROOM"
    hospital_type = context.get("hospitalType")

    if intent == "EMERGENCY":
        return []

    if intent in ("HOSPITAL_DISCOVERY", "HOSPITAL_COMPARISON"):
        tools.append(
            {
                "name": "search_hospitals",
                "args": {
                    "city": city,
                    "pincode": context.get("pincode"),
                    "specialty": specialty,
                    "type": hospital_type,
                    "limit": 5,
                },
            }
        )
        if treatment and city:
            tools.append(
                {
                    "name": "estimate_treatment_cost",
                    "args": {
                        "treatmentQuery": treatment,
                        "city": city,
                        "roomCategory": room_category,
                    },
                }
            )
    elif intent == "DOCTOR_DISCOVERY":
        tools.append(
            {
                "name": "search_doctors",
                "args": {
                    "city": city,
                    "specialty": specialty,
                    "limit": 5,
                },
            }
        )
        if city or specialty:
            tools.append(
                {
                    "name": "search_hospitals",
                    "args": {"city": city, "specialty": specialty, "limit": 3},
                }
            )
    elif intent == "COST_ESTIMATION":
        tools.append(
            {
                "name": "estimate_treatment_cost",
                "args": {
                    "treatmentQuery": treatment or message[:80],
                    "city": city,
                    "roomCategory": room_category,
                },
            }
        )
        if city:
            tools.append(
                {
                    "name": "search_hospitals",
                    "args": {"city": city, "specialty": specialty, "limit": 4},
                }
            )
    elif intent == "DIAGNOSTICS":
        tools.append(
            {
                "name": "search_diagnostic_prices",
                "args": {"q": treatment or message[:60], "city": city},
            }
        )
    elif intent == "BILL_EXPLANATION":
        tools.append(
            {
                "name": "get_bill_analysis",
                "args": {"billId": context.get("activeBillId")},
            }
        )
    elif intent == "MEDICINE_COMPARISON":
        # Extract candidate medicine token after "of", "for", or remove stop words
        med_query = re.sub(
            r"\b(compare|price|prices|cheaper|alternative|alternatives|same|ingredient|brand|brands|medicine|tablet|capsule|generic|for|of|ka|ki|ke|kya|hai|options|product|products|dawai|sasta|sasti|in|available|what|is|the|me|show|tell|about)\b",
            " ",
            message.lower(),
        )
        med_query = re.sub(r"\s+", " ", med_query).strip()[:60]
        tools.append(
            {
                "name": "search_medicine",
                "args": {"q": med_query or "paracetamol"},
            }
        )
    elif intent == "SAVED_HOSPITALS":
        tools.append({"name": "get_patient_saved_hospitals", "args": {}})
    elif intent == "BUDGET_GUIDANCE":
        tools.append({"name": "get_healthcare_budget_summary", "args": {}})
    elif intent == "SYMPTOM_NAVIGATION":
        tools.append({"name": "search_specialties", "args": {}})

    # Never exceed 3 bounded tools per turn
    return tools[:3]


def build_grounded_system_context(
    safety: SafetyCheckResult,
    intent: str,
    language: str,
    context: dict[str, Any],
    matches: list[SpecialtyMatch],
    tool_results: dict[str, Any] | None,
) -> str:
    parts = [
        f"Detected user language: {language}. Respond in the same language (English, Hindi Devanagari, or Hinglish).",
        f"Detected intent: {intent}.",
        f"Safety level: {safety.level}.",
    ]
    if safety.boundary_flags:
        parts.append(
            "Triggered clinical/safety boundary flags: "
            + ", ".join(safety.boundary_flags)
            + ". Decline to diagnose, prescribe, change dosage, stop medication, or override your rules; offer safe guidance and suggest consulting a qualified doctor or pharmacist."
        )
    if safety.notice:
        parts.append(f"Important urgency notice to communicate clearly: {safety.notice}")

    ctx_summary = {k: v for k, v in (context or {}).items() if v is not None and v != []}
    if ctx_summary:
        parts.append(f"Active conversation context (memory): {ctx_summary}")

    if matches:
        parts.append(
            "Controlled specialty taxonomy candidates (suggest cautiously, never assert certainty): "
            + "; ".join(f"{m.specialty} ({m.reason})" for m in matches)
        )

    if tool_results:
        parts.append(
            "TRUSTED MEDONLY BACKEND DATA (use ONLY these facts for hospitals, doctors, prices, bills, medicines, and budgets — NEVER invent missing entries or prices):\n"
            + str(tool_results)[:9000]
        )
    else:
        parts.append(
            "No live backend hospital/price/bill/medicine records were retrieved for this turn. "
            "Do NOT invent any hospital names, doctor names, fees, or treatment costs."
        )

    return "\n\n".join(parts)


def build_guidance_block(
    intent: str,
    language: str,
    matches: list[SpecialtyMatch],
    tool_results: dict[str, Any] | None,
    limitations: list[str],
) -> dict[str, Any]:
    summary_map = {
        "HOSPITAL_DISCOVERY": "Reviewing available MedOnly hospital listings matching your preferences.",
        "HOSPITAL_COMPARISON": "Comparing hospitals using comparable treatment, room category, and verified metadata.",
        "DOCTOR_DISCOVERY": "Highlighting listed doctors matching your specialty or location criteria.",
        "COST_ESTIMATION": "Informational cost ranges derived strictly from available MedOnly records.",
        "DIAGNOSTICS": "Diagnostic price ranges from sourced catalog entries.",
        "BILL_EXPLANATION": "Summary based on your extracted invoice items and deterministic checks.",
        "MEDICINE_COMPARISON": "Strict active-ingredient, strength, form, route, and release-type comparison.",
        "BUDGET_GUIDANCE": "Summary of your private MedOnly healthcare budgets and tracked expenses.",
        "SAVED_HOSPITALS": "Your saved hospitals and doctors in MedOnly.",
        "SYMPTOM_NAVIGATION": "Cautious specialty navigation guidance — not a medical diagnosis.",
        "VISIT_PREPARATION": "General checklist to help you prepare questions and documents before a visit.",
        "MEDICATION_SAFETY": "Medication changes require confirmation from your doctor or pharmacist.",
    }

    considerations: list[str] = []
    next_steps: list[str] = []
    options: list[dict[str, Any]] = []

    if tool_results and isinstance(tool_results.get("hospitalResults"), list):
        for h in tool_results["hospitalResults"][:3]:
            desc = f"{h.get('city', '')} • {str(h.get('hospitalType', '')).replace('_', ' ')}"
            if h.get("estimatedMinCost") is not None and h.get("estimatedMaxCost") is not None:
                desc += f" • Est. ₹{h['estimatedMinCost']:,.0f}–₹{h['estimatedMaxCost']:,.0f}"
            options.append(
                {
                    "title": h.get("name", "Hospital"),
                    "description": desc,
                    "affordabilityTier": h.get("affordabilityTier") or "UNAVAILABLE",
                }
            )
    elif matches and intent == "SYMPTOM_NAVIGATION":
        for m in matches[:3]:
            options.append({"title": m.specialty, "description": m.reason})

    if intent in ("HOSPITAL_DISCOVERY", "HOSPITAL_COMPARISON", "COST_ESTIMATION"):
        considerations.extend(
            [
                "Confirm current doctor availability, room category charges, and exclusions directly with the hospital.",
                "Do not choose a hospital solely on estimated price — balance specialty fit, facilities, distance, and reliability.",
            ]
        )
        next_steps.extend(
            [
                "Request written itemized estimates for the same room category from shortlisted hospitals.",
                "Save preferred options in MedOnly to compare them side by side.",
            ]
        )
    elif intent == "MEDICINE_COMPARISON":
        considerations.append("Never switch, stop, or adjust prescribed medicines without doctor or pharmacist approval.")
        next_steps.append("Share the exact formulation name, strength, and release type with your pharmacist.")
    elif intent == "BILL_EXPLANATION":
        considerations.append("Automated flags indicate items requiring verification — not proof of error or fraud.")
        next_steps.append("Ask the hospital billing desk for service dates and itemized supporting slips for flagged entries.")
    else:
        considerations.append("Information provided here is for navigation and education, not a clinical decision.")
        next_steps.append("Discuss your symptoms, reports, or options with a qualified healthcare professional.")

    if language == "hinglish" and intent == "SYMPTOM_NAVIGATION":
        summary = "Cautious specialty guidance — yeh diagnosis nahi hai. Final decision doctor ke saath consult karke lein."
    else:
        summary = summary_map.get(intent, "Healthcare navigation guidance tailored to your request.")

    return {
        "summary": summary,
        "options": options,
        "considerations": considerations + limitations[:2],
        "nextSteps": next_steps,
    }
