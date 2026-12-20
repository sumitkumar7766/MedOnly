import re
from rapidfuzz import fuzz


CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("ICU", ["icu", "intensive care", "ccu", "nicu", "picu"]),
    ("ROOM_CHARGES", ["room", "ward", "bed charge", "deluxe", "suite", "accommodation"]),
    ("OPERATION_THEATRE", ["operation theatre", "ot charge", "theatre"]),
    ("ANESTHESIA", ["anesthesia", "anaesthesia", "anesthetist"]),
    ("SURGERY", ["surgery", "surgical", "laparoscop", "angioplasty", "replacement"]),
    ("DOCTOR_FEES", ["doctor fee", "surgeon fee", "specialist fee", "visit fee", "physician fee"]),
    ("CONSULTATION", ["consultation", "opd", "consult"]),
    ("NURSING_CHARGES", ["nursing", "nurse"]),
    ("IMAGING", ["mri", "ct scan", "x-ray", "xray", "ultrasound", "usg", "ecg", "echo", "scan"]),
    ("LABORATORY", ["cbc", "blood", "lipid", "thyroid", "hba1c", "urine", "pathology", "biopsy", "culture"]),
    ("DIAGNOSTIC_TESTS", ["diagnostic", "test", "lab"]),
    ("PHARMACY", ["pharmacy", "tablet", "capsule", "syrup", "injection", "iv fluid"]),
    ("MEDICINES", ["medicine", "medication", "drug", "paracetamol", "antibiotic"]),
    ("CONSUMABLES", ["glove", "syringe", "gauze", "bandage", "cannula", "mask", "consumable", "kit"]),
    ("MEDICAL_EQUIPMENT", ["monitor", "ventilator", "pump", "equipment", "oxygen"]),
    ("DISCOUNTS", ["discount", "concession", "rebate"]),
    ("TAXES", ["gst", "cgst", "sgst", "igst", "tax"]),
    ("PROCEDURES", ["procedure", "dressing", "catheter", "nebuliz"]),
]


def classify_charge(description: str) -> str:
    lowered = description.lower()
    for category, keywords in CATEGORY_RULES:
        for kw in keywords:
            if kw in lowered:
                return category
    return "UNCLASSIFIED"


def normalize_description(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def validate_bill_arithmetic(
    items: list[dict],
    printed_subtotal: float | None,
    printed_tax: float | None,
    printed_discount: float | None,
    printed_total: float | None,
    amount_paid: float | None,
    printed_outstanding: float | None,
) -> dict:
    item_totals = [i["totalAmount"] for i in items if i.get("totalAmount") is not None]
    calc_subtotal = round(sum(item_totals), 2) if item_totals else None

    tax_val = printed_tax or 0.0
    discount_val = printed_discount or 0.0
    base_for_final = printed_subtotal if printed_subtotal is not None else calc_subtotal
    calc_final = (
        round(base_for_final + tax_val - discount_val, 2) if base_for_final is not None else None
    )

    subtotal_diff = (
        round(calc_subtotal - printed_subtotal, 2)
        if calc_subtotal is not None and printed_subtotal is not None
        else None
    )
    final_diff = (
        round(calc_final - printed_total, 2)
        if calc_final is not None and printed_total is not None
        else None
    )
    outstanding_calc = (
        round(printed_total - amount_paid, 2)
        if printed_total is not None and amount_paid is not None
        else None
    )

    tolerance = 2.0  # INR rounding tolerance
    if calc_subtotal is None and printed_total is None:
        status_label = "INSUFFICIENT_DATA"
        explanation = "Not enough numeric values were extracted to perform arithmetic verification."
    elif (subtotal_diff is not None and abs(subtotal_diff) > tolerance) or (
        final_diff is not None and abs(final_diff) > tolerance
    ):
        status_label = "DISCREPANCY"
        explanation = (
            "Calculated totals differ from the printed bill totals beyond standard rounding tolerance. "
            "Please verify discounts, inclusive/exclusive taxes, or missing line items with the billing desk."
        )
    else:
        status_label = "MATCH"
        explanation = "Available extracted totals match within rounding tolerance."

    return {
        "calculatedSubtotal": calc_subtotal,
        "printedSubtotal": printed_subtotal,
        "subtotalDifference": subtotal_diff,
        "calculatedFinalAmount": calc_final,
        "printedFinalAmount": printed_total,
        "finalDifference": final_diff,
        "outstandingCalculated": outstanding_calc,
        "printedOutstanding": printed_outstanding,
        "status": status_label,
        "explanation": explanation,
    }


def detect_duplicates_and_anomalies(items: list[dict]) -> list[dict]:
    """
    Deterministic rule-based billing discrepancy & duplicate candidate detector.
    NEVER uses the word 'FRAUD' and NEVER modifies totals.
    """
    findings: list[dict] = []

    for idx, item in enumerate(items):
        item_id = str(item.get("id", f"idx-{idx}"))
        qty = item.get("quantity")
        unit_price = item.get("unitPrice")
        total = item.get("totalAmount")
        discount = item.get("discount") or 0.0
        tax = item.get("tax") or 0.0
        desc = item.get("originalDescription", "")
        category = item.get("category") or classify_charge(desc)
        confidence = item.get("extractionConfidence")

        # Negative values (outside explicit discounts)
        if total is not None and total < 0 and category != "DISCOUNTS":
            findings.append(
                {
                    "billItemIds": [item_id],
                    "findingType": "NEGATIVE_VALUE",
                    "severity": "MEDIUM",
                    "description": f"Unexpected negative amount on '{desc}'.",
                    "reason": "Non-discount line item contains a negative value.",
                    "evidence": f"Amount: {total}",
                    "amountInvolved": total,
                    "detectionMethod": "DETERMINISTIC",
                    "confidence": 1.0,
                    "reviewStatus": "NEEDS_REVIEW",
                    "suggestedAction": "Verify whether this entry represents a refund, adjustment, or OCR sign error.",
                }
            )

        # Quantity * Unit Price mismatch
        if qty is not None and unit_price is not None and total is not None:
            expected = round(qty * unit_price - discount + tax, 2)
            if abs(expected - total) > 2.0:
                findings.append(
                    {
                        "billItemIds": [item_id],
                        "findingType": "ARITHMETIC_MISMATCH",
                        "severity": "HIGH",
                        "description": f"Line total mismatch on '{desc}'.",
                        "reason": "Quantity × unit price (adjusted for item discount/tax) does not match printed total.",
                        "evidence": f"Expected {expected}, printed {total} (qty={qty}, unitPrice={unit_price}).",
                        "amountInvolved": round(total - expected, 2),
                        "detectionMethod": "DETERMINISTIC",
                        "confidence": 1.0,
                        "reviewStatus": "NEEDS_REVIEW",
                        "suggestedAction": "Check unit price, pack size, or hidden adjustments with the billing department.",
                    }
                )

        # High quantity sanity notice
        if qty is not None and qty >= 100:
            findings.append(
                {
                    "billItemIds": [item_id],
                    "findingType": "HIGH_QUANTITY",
                    "severity": "LOW",
                    "description": f"High quantity ({qty}) recorded for '{desc}'.",
                    "reason": "Large quantities can be legitimate for consumables/tablets or may indicate a decimal extraction error.",
                    "evidence": f"Quantity: {qty}",
                    "amountInvolved": total,
                    "detectionMethod": "DETERMINISTIC",
                    "confidence": 0.9,
                    "reviewStatus": "NEEDS_REVIEW",
                    "suggestedAction": "Confirm the billed unit and quantity against the original invoice.",
                }
            )

        # Unclassified or low confidence
        if category == "UNCLASSIFIED":
            findings.append(
                {
                    "billItemIds": [item_id],
                    "findingType": "UNCLASSIFIED_ITEM",
                    "severity": "INFORMATION",
                    "description": f"Item '{desc}' could not be automatically categorized.",
                    "reason": "Description did not match a standard billing category rule.",
                    "evidence": f"Original text: '{desc}'",
                    "amountInvolved": total,
                    "detectionMethod": "DETERMINISTIC",
                    "confidence": 0.6,
                    "reviewStatus": "NEEDS_REVIEW",
                    "suggestedAction": "Review and assign the appropriate category manually.",
                }
            )
        if confidence is not None and confidence < 0.7:
            findings.append(
                {
                    "billItemIds": [item_id],
                    "findingType": "LOW_CONFIDENCE",
                    "severity": "LOW",
                    "description": f"Low extraction confidence for '{desc}'.",
                    "reason": "Automated OCR confidence score fell below 70%.",
                    "evidence": f"Confidence: {round(confidence * 100, 1)}%",
                    "amountInvolved": total,
                    "detectionMethod": "DETERMINISTIC",
                    "confidence": confidence,
                    "reviewStatus": "NEEDS_REVIEW",
                    "suggestedAction": "Compare this row against the uploaded bill image or PDF.",
                }
            )

    # Duplicate candidate detection across pairs
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            a, b = items[i], items[j]
            norm_a = normalize_description(a.get("originalDescription", ""))
            norm_b = normalize_description(b.get("originalDescription", ""))
            if not norm_a or not norm_b:
                continue
            similarity = fuzz.token_sort_ratio(norm_a, norm_b)
            same_amount = (
                a.get("totalAmount") is not None
                and b.get("totalAmount") is not None
                and abs(a["totalAmount"] - b["totalAmount"]) <= 0.01
            )
            same_qty = a.get("quantity") == b.get("quantity")
            if similarity >= 88 and same_amount and same_qty:
                id_a = str(a.get("id", f"idx-{i}"))
                id_b = str(b.get("id", f"idx-{j}"))
                findings.append(
                    {
                        "billItemIds": [id_a, id_b],
                        "findingType": "POSSIBLE_DUPLICATE",
                        "severity": "MEDIUM",
                        "description": f"Possible duplicate entry: '{a.get('originalDescription', '')}'.",
                        "reason": (
                            "Similar description, identical quantity, and matching total amount appear more than once. "
                            "Note: repeated charges can be legitimate if delivered on different dates or sessions."
                        ),
                        "evidence": (
                            f"Similarity: {similarity}%, amount: {a.get('totalAmount')}, "
                            f"pages: {a.get('pageNumber')} & {b.get('pageNumber')}"
                        ),
                        "amountInvolved": a.get("totalAmount"),
                        "detectionMethod": "RULE_SIMILARITY",
                        "confidence": round(similarity / 100.0, 2),
                        "reviewStatus": "POSSIBLE_DUPLICATE",
                        "suggestedAction": "Verify service dates and timestamps with the hospital billing department.",
                    }
                )

    return findings
