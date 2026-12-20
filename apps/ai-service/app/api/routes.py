from fastapi import APIRouter, Depends, HTTPException, status
from app.core.security import verify_internal_secret
from app.schemas.models import (
    BillAnalyzeRequest,
    BillExplainRequest,
    ChatRequest,
    SymptomNavigationRequest,
)
from app.services.safety_service import evaluate_safety
from app.services.specialty_service import recommend_specialties
from app.services.llm_service import generate_llm_response
from app.services.bill_intelligence import (
    classify_charge,
    detect_duplicates_and_anomalies,
    normalize_description,
    validate_bill_arithmetic,
)

router = APIRouter(
    prefix="/internal/v1",
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/chat")
async def chat_endpoint(payload: ChatRequest) -> dict:
    # Deterministic safety layer MUST run before LLM generation
    safety = evaluate_safety(payload.message)
    matches, follow_ups = recommend_specialties(payload.message, safety.level)
    suggested_specialties = [
        {"specialty": m.specialty, "reason": m.reason, "urgencyHint": m.urgency_hint}
        for m in matches
    ]

    if safety.level == "EMERGENCY":
        # Never delay emergency advice waiting on an LLM
        return {
            "success": True,
            "message": "Emergency safety notice generated.",
            "data": {
                "answer": safety.notice,
                "safetyMetadata": {
                    "level": safety.level,
                    "triggeredRules": safety.triggered_rules,
                    "notice": safety.notice,
                },
                "suggestedSpecialties": [
                    {
                        "specialty": "Emergency Medicine",
                        "reason": "Immediate emergency evaluation is recommended.",
                        "urgencyHint": "EMERGENCY",
                    }
                ],
                "followUpQuestions": [],
            },
        }

    messages = [
        *[{"role": m.role, "content": m.content} for m in payload.history],
        {"role": "user", "content": payload.message},
    ]
    extra_context = (
        f"Safety assessment: {safety.level}. "
        f"Potentially relevant specialties: {', '.join(m.specialty for m in matches)}."
    )
    answer = await generate_llm_response(messages, extra_context)

    return {
        "success": True,
        "message": "Response generated successfully.",
        "data": {
            "answer": answer,
            "safetyMetadata": {
                "level": safety.level,
                "triggeredRules": safety.triggered_rules,
                "notice": safety.notice,
            },
            "suggestedSpecialties": suggested_specialties,
            "followUpQuestions": follow_ups,
        },
    }


@router.post("/symptom-navigation")
async def symptom_navigation_endpoint(payload: SymptomNavigationRequest) -> dict:
    combined = " ".join(
        [
            *payload.symptoms,
            payload.duration or "",
            payload.severity or "",
        ]
    )
    safety = evaluate_safety(combined)
    matches, follow_ups = recommend_specialties(combined, safety.level)

    return {
        "success": True,
        "message": "Symptom navigation suggestions generated.",
        "data": {
            "symptoms": payload.symptoms,
            "safetyLevel": safety.level,
            "safetyNotice": safety.notice,
            "suggestedSpecialties": [
                {"specialty": m.specialty, "reason": m.reason, "urgencyHint": m.urgency_hint}
                for m in matches
            ],
            "followUpQuestions": follow_ups,
            "disclaimer": (
                "These suggestions are for healthcare navigation only and are not a medical diagnosis. "
                "Always consult a qualified healthcare professional."
            ),
        },
    }


@router.post("/bills/analyze")
async def bill_analyze_endpoint(payload: BillAnalyzeRequest) -> dict:
    raw_items = [item.model_dump() for item in payload.items]
    classified_items = []
    for item in raw_items:
        cat = item.get("category") or classify_charge(item["originalDescription"])
        classified_items.append(
            {
                **item,
                "normalizedDescription": normalize_description(item["originalDescription"]),
                "category": cat,
                "classificationSource": "RULE_BASED",
            }
        )

    arithmetic = validate_bill_arithmetic(
        items=classified_items,
        printed_subtotal=payload.printedSubtotal,
        printed_tax=payload.printedTax,
        printed_discount=payload.printedDiscount,
        printed_total=payload.printedTotal,
        amount_paid=payload.amountPaid,
        printed_outstanding=payload.printedOutstanding,
    )
    findings = detect_duplicates_and_anomalies(classified_items)

    return {
        "success": True,
        "message": "Deterministic bill analysis completed.",
        "data": {
            "classifiedItems": classified_items,
            "arithmeticValidation": arithmetic,
            "findings": findings,
        },
    }


@router.post("/bills/explain")
async def bill_explain_endpoint(payload: BillExplainRequest) -> dict:
    if not payload.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No bill items provided for explanation.",
        )

    summary_lines = [
        f"- {i.originalDescription} (qty={i.quantity}, total={i.totalAmount}, category={i.category})"
        for i in payload.items[:40]
    ]
    finding_lines = [
        f"- [{f.get('severity')}] {f.get('description')}: {f.get('reason')}"
        for f in payload.findings[:20]
    ]
    prompt = (
        "Explain the following extracted hospital bill data in plain language for the patient. "
        "Separate facts from items requiring verification, never declare fraud, and suggest "
        "clear questions to ask the billing department.\n\n"
        f"Hospital: {payload.hospitalName or 'Unknown'}\n"
        f"Arithmetic status: {payload.arithmeticStatus}\n"
        f"Items:\n{chr(10).join(summary_lines)}\n\n"
        f"Flagged findings:\n{chr(10).join(finding_lines) if finding_lines else 'None'}"
    )
    explanation = await generate_llm_response([{"role": "user", "content": prompt}])
    return {
        "success": True,
        "message": "Bill explanation generated.",
        "data": {"explanation": explanation},
    }
