import json
from typing import AsyncIterator
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from app.core.security import verify_internal_secret
from app.schemas.models import (
    BillAnalyzeRequest,
    BillExplainRequest,
    ChatRequest,
    PlanToolsRequest,
    SymptomNavigationRequest,
)
from app.services.safety_service import (
    classify_intent,
    detect_language,
    evaluate_safety,
    sanitize_ai_output,
)
from app.services.specialty_service import recommend_specialties
from app.services.llm_service import generate_llm_response, stream_openrouter_response
from app.services.guidance_service import (
    build_grounded_system_context,
    build_guidance_block,
    extract_context_updates,
    plan_approved_tools,
)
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


def _sse_event(event: str, payload: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.post("/plan-tools")
async def plan_tools_endpoint(payload: PlanToolsRequest) -> dict:
    safety = evaluate_safety(payload.message)
    language = detect_language(payload.message)
    intent = classify_intent(payload.message, safety)
    matches, _ = recommend_specialties(payload.message, safety.level)
    updated_context = extract_context_updates(
        payload.message,
        payload.conversationContext,
        intent,
        language,
        matches,
    )
    planned_tools = plan_approved_tools(payload.message, intent, updated_context)

    return {
        "success": True,
        "message": "Tool plan generated.",
        "data": {
            "intent": intent,
            "language": language,
            "safetyMetadata": {
                "level": safety.level,
                "triggeredRules": safety.triggered_rules,
                "notice": safety.notice,
            },
            "boundaryFlags": safety.boundary_flags,
            "updatedContext": updated_context,
            "plannedTools": planned_tools,
        },
    }


@router.post("/chat")
async def chat_endpoint(payload: ChatRequest) -> dict:
    # Deterministic safety layer MUST run before LLM generation
    safety = evaluate_safety(payload.message)
    language = detect_language(payload.message)
    intent = classify_intent(payload.message, safety)
    matches, follow_ups = recommend_specialties(payload.message, safety.level)
    suggested_specialties = [
        {"specialty": m.specialty, "reason": m.reason, "urgencyHint": m.urgency_hint}
        for m in matches
    ]
    updated_context = extract_context_updates(
        payload.message,
        payload.conversationContext,
        intent,
        language,
        matches,
    )

    if safety.level == "EMERGENCY":
        return {
            "success": True,
            "message": "Emergency safety notice generated.",
            "data": {
                "content": safety.notice,
                "answer": safety.notice,
                "intent": "EMERGENCY",
                "language": language,
                "emergency": True,
                "safetyMetadata": {
                    "level": safety.level,
                    "triggeredRules": safety.triggered_rules,
                    "notice": safety.notice,
                },
                "guidance": {
                    "summary": "Immediate emergency care is recommended.",
                    "options": [
                        {
                            "title": "Emergency Services (India: 112 / 108)",
                            "description": "Call local emergency services or visit the nearest emergency department immediately.",
                        }
                    ],
                    "considerations": [
                        "MedOnly AI cannot reliably assess emergencies through chat.",
                        "No emergency service has been contacted on your behalf.",
                    ],
                    "nextSteps": [
                        "Call 112 or 108 immediately if experiencing serious warning signs.",
                        "Have someone stay with you until professional help arrives.",
                    ],
                },
                "suggestedSpecialties": suggested_specialties,
                "followUpQuestions": [],
                "sources": [],
                "limitations": ["Emergency response bypassed LLM to avoid delay."],
                "contextState": updated_context,
                "model": None,
                "usage": {},
            },
        }

    messages = [
        *[{"role": m.role, "content": m.content} for m in payload.history],
        {"role": "user", "content": payload.message},
    ]
    extra_context = build_grounded_system_context(
        safety=safety,
        intent=intent,
        language=language,
        context=updated_context,
        matches=matches,
        tool_results=payload.toolResults or None,
    )

    llm_result = await generate_llm_response(messages, extra_context)
    cleaned_answer, audit_notes = sanitize_ai_output(llm_result["content"], safety.level)

    tool_limitations = list((payload.toolResults or {}).get("limitations") or [])
    limitations = [*tool_limitations, *audit_notes]
    sources = list((payload.toolResults or {}).get("sources") or [])
    guidance = build_guidance_block(intent, language, matches, payload.toolResults, limitations)

    return {
        "success": True,
        "message": "Response generated successfully.",
        "data": {
            "content": cleaned_answer,
            "answer": cleaned_answer,
            "intent": intent,
            "language": language,
            "emergency": False,
            "safetyMetadata": {
                "level": safety.level,
                "triggeredRules": safety.triggered_rules,
                "notice": safety.notice,
            },
            "guidance": guidance,
            "suggestedSpecialties": suggested_specialties,
            "followUpQuestions": follow_ups,
            "sources": sources,
            "limitations": limitations,
            "contextState": updated_context,
            "model": llm_result.get("model"),
            "usage": llm_result.get("usage") or {},
        },
    }


@router.post("/chat/stream")
async def chat_stream_endpoint(payload: ChatRequest) -> StreamingResponse:
    safety = evaluate_safety(payload.message)
    language = detect_language(payload.message)
    intent = classify_intent(payload.message, safety)
    matches, follow_ups = recommend_specialties(payload.message, safety.level)
    suggested_specialties = [
        {"specialty": m.specialty, "reason": m.reason, "urgencyHint": m.urgency_hint}
        for m in matches
    ]
    updated_context = extract_context_updates(
        payload.message,
        payload.conversationContext,
        intent,
        language,
        matches,
    )

    async def event_gen() -> AsyncIterator[str]:
        if safety.level == "EMERGENCY":
            yield _sse_event(
                "meta",
                {
                    "intent": "EMERGENCY",
                    "language": language,
                    "emergency": True,
                    "safetyMetadata": {
                        "level": safety.level,
                        "triggeredRules": safety.triggered_rules,
                        "notice": safety.notice,
                    },
                    "suggestedSpecialties": suggested_specialties,
                },
            )
            yield _sse_event("token", {"delta": safety.notice})
            yield _sse_event(
                "done",
                {
                    "content": safety.notice,
                    "intent": "EMERGENCY",
                    "language": language,
                    "emergency": True,
                    "safetyMetadata": {
                        "level": safety.level,
                        "triggeredRules": safety.triggered_rules,
                        "notice": safety.notice,
                    },
                    "guidance": {
                        "summary": "Immediate emergency care is recommended.",
                        "options": [
                            {
                                "title": "Emergency Services (India: 112 / 108)",
                                "description": "Call local emergency services or visit the nearest emergency department immediately.",
                            }
                        ],
                        "considerations": [
                            "MedOnly AI cannot reliably assess emergencies through chat.",
                            "No emergency service has been contacted on your behalf.",
                        ],
                        "nextSteps": ["Call 112 or 108 right away if experiencing serious warning signs."],
                    },
                    "suggestedSpecialties": suggested_specialties,
                    "followUpQuestions": [],
                    "sources": [],
                    "limitations": ["Emergency response bypassed LLM to avoid delay."],
                    "contextState": updated_context,
                    "model": None,
                    "usage": {},
                },
            )
            return

        yield _sse_event(
            "meta",
            {
                "intent": intent,
                "language": language,
                "emergency": False,
                "safetyMetadata": {
                    "level": safety.level,
                    "triggeredRules": safety.triggered_rules,
                    "notice": safety.notice,
                },
                "suggestedSpecialties": suggested_specialties,
            },
        )

        messages = [
            *[{"role": m.role, "content": m.content} for m in payload.history],
            {"role": "user", "content": payload.message},
        ]
        extra_context = build_grounded_system_context(
            safety=safety,
            intent=intent,
            language=language,
            context=updated_context,
            matches=matches,
            tool_results=payload.toolResults or None,
        )

        full_text_parts: list[str] = []
        reported_model: str | None = None
        usage: dict = {}

        async for evt in stream_openrouter_response(messages, extra_context):
            if evt["type"] == "token":
                full_text_parts.append(evt["delta"])
                yield _sse_event("token", {"delta": evt["delta"]})
            elif evt["type"] == "error":
                yield _sse_event("error", {"status": evt["status"], "message": evt["message"]})
                return
            elif evt["type"] == "done":
                reported_model = evt.get("model")
                usage = evt.get("usage") or {}

        cleaned_answer, audit_notes = sanitize_ai_output("".join(full_text_parts), safety.level)
        tool_limitations = list((payload.toolResults or {}).get("limitations") or [])
        limitations = [*tool_limitations, *audit_notes]
        sources = list((payload.toolResults or {}).get("sources") or [])
        guidance = build_guidance_block(intent, language, matches, payload.toolResults, limitations)

        yield _sse_event(
            "done",
            {
                "content": cleaned_answer,
                "intent": intent,
                "language": language,
                "emergency": False,
                "safetyMetadata": {
                    "level": safety.level,
                    "triggeredRules": safety.triggered_rules,
                    "notice": safety.notice,
                },
                "guidance": guidance,
                "suggestedSpecialties": suggested_specialties,
                "followUpQuestions": follow_ups,
                "sources": sources,
                "limitations": limitations,
                "contextState": updated_context,
                "model": reported_model,
                "usage": usage,
            },
        )

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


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
    llm_res = await generate_llm_response([{"role": "user", "content": prompt}])
    cleaned, _ = sanitize_ai_output(llm_res["content"], "NORMAL")
    return {
        "success": True,
        "message": "Bill explanation generated.",
        "data": {"explanation": cleaned, "model": llm_res.get("model")},
    }
