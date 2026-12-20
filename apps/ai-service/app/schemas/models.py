from typing import Any
from pydantic import BaseModel, Field


class ChatMessageInput(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=4000)


class PlanToolsRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversationContext: dict[str, Any] = Field(default_factory=dict)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessageInput] = Field(default_factory=list, max_length=20)
    conversationContext: dict[str, Any] = Field(default_factory=dict)
    toolResults: dict[str, Any] = Field(default_factory=dict)


class SymptomNavigationRequest(BaseModel):
    symptoms: list[str] = Field(min_length=1, max_length=15)
    duration: str | None = Field(default=None, max_length=120)
    severity: str | None = Field(default=None, max_length=60)


class BillItemInput(BaseModel):
    id: str | None = None
    originalDescription: str
    category: str | None = None
    quantity: float | None = None
    unitPrice: float | None = None
    totalAmount: float | None = None
    discount: float | None = None
    tax: float | None = None
    pageNumber: int | None = None
    extractionConfidence: float | None = None


class BillAnalyzeRequest(BaseModel):
    items: list[BillItemInput] = Field(default_factory=list)
    printedSubtotal: float | None = None
    printedTax: float | None = None
    printedDiscount: float | None = None
    printedTotal: float | None = None
    amountPaid: float | None = None
    printedOutstanding: float | None = None


class BillExplainRequest(BaseModel):
    hospitalName: str | None = None
    items: list[BillItemInput] = Field(default_factory=list)
    arithmeticStatus: str = "INSUFFICIENT_DATA"
    findings: list[dict] = Field(default_factory=list)
