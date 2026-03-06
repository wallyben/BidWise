"""
Proposal generation service.

1. Calls OpenAI GPT-4 to write a professional summary paragraph.
2. Builds a PDF report using ReportLab.
3. Uploads the PDF to S3 and returns the URL.
"""

import io
import uuid
from datetime import date
from typing import List

from loguru import logger
from openai import OpenAI
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)

from app.core.config import get_settings
from app.schemas.project import EstimateResponse
from app.services.storage import upload_bytes

settings = get_settings()


def _generate_summary(project_name: str, client_name: str, estimate: EstimateResponse) -> str:
    """Use GPT-4 to write a professional proposal summary."""
    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    prompt = (
        f"You are writing a professional trade contractor bid proposal. "
        f"Project: {project_name} for client {client_name}. "
        f"Material cost: ${estimate.material_subtotal:,.2f}, "
        f"Labor cost: ${estimate.labor_subtotal:,.2f}, "
        f"Total: ${estimate.total:,.2f}. "
        f"Write 2-3 concise professional paragraphs summarising the scope of work, "
        f"our commitment to quality, and the value provided. Use a confident, friendly tone."
    )
    try:
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=400,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        logger.warning(f"GPT-4 summary generation failed: {e}")
        return (
            f"We are pleased to submit this proposal for {project_name}. "
            f"Our team will complete the specified scope of work with the highest standards "
            f"of craftsmanship and professionalism. Please review the itemised estimate below."
        )


def generate_pdf(
    project_name: str,
    client_name: str,
    estimate: EstimateResponse,
    summary_text: str,
) -> bytes:
    """Build and return a PDF proposal as bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=0.75 * inch,
        leftMargin=0.75 * inch,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch,
    )
    styles = getSampleStyleSheet()
    brand_color = colors.HexColor("#2563EB")  # Tailwind blue-600

    title_style = ParagraphStyle(
        "Title", parent=styles["Heading1"], textColor=brand_color, fontSize=20, spaceAfter=4
    )
    subtitle_style = ParagraphStyle(
        "Subtitle", parent=styles["Normal"], textColor=colors.grey, fontSize=10, spaceAfter=12
    )
    body_style = styles["BodyText"]

    story = []

    # Header
    story.append(Paragraph("BidWise", title_style))
    story.append(Paragraph("AI-Powered Trade Contractor Proposal", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1, color=brand_color))
    story.append(Spacer(1, 0.2 * inch))

    # Project info
    story.append(Paragraph(f"<b>Project:</b> {project_name}", body_style))
    story.append(Paragraph(f"<b>Client:</b> {client_name}", body_style))
    story.append(Paragraph(f"<b>Date:</b> {date.today().strftime('%B %d, %Y')}", body_style))
    story.append(Spacer(1, 0.2 * inch))

    # Summary
    story.append(Paragraph("Scope Summary", styles["Heading2"]))
    story.append(Paragraph(summary_text, body_style))
    story.append(Spacer(1, 0.2 * inch))

    # Materials table
    story.append(Paragraph("Material Estimate", styles["Heading2"]))
    mat_data = [["Item", "Qty", "Unit", "Unit Cost", "Total"]]
    for m in estimate.materials:
        mat_data.append(
            [m.label, f"{m.quantity:.0f}", m.unit, f"${m.unit_cost:,.2f}", f"${m.total_cost:,.2f}"]
        )
    mat_data.append(["", "", "", "Subtotal", f"${estimate.material_subtotal:,.2f}"])
    _append_table(story, mat_data, brand_color)
    story.append(Spacer(1, 0.15 * inch))

    # Labor table
    story.append(Paragraph("Labor Estimate", styles["Heading2"]))
    lab_data = [["Item", "Qty", "Hrs/Unit", "Total Hrs", "Rate", "Total"]]
    for l in estimate.labor:
        lab_data.append(
            [
                l.label,
                f"{l.quantity:.0f}",
                f"{l.hours_per_unit:.2f}",
                f"{l.total_hours:.1f}",
                f"${l.hourly_rate:,.2f}/hr",
                f"${l.total_cost:,.2f}",
            ]
        )
    lab_data.append(["", "", "", "", "Subtotal", f"${estimate.labor_subtotal:,.2f}"])
    _append_table(story, lab_data, brand_color)
    story.append(Spacer(1, 0.15 * inch))

    # Totals
    totals_data = [
        ["Material Subtotal", f"${estimate.material_subtotal:,.2f}"],
        ["Labor Subtotal", f"${estimate.labor_subtotal:,.2f}"],
        [f"Overhead & Profit ({estimate.overhead_pct:.0f}%)", f"${estimate.overhead_amount:,.2f}"],
        ["TOTAL", f"${estimate.total:,.2f}"],
    ]
    t = Table(totals_data, colWidths=[4 * inch, 2 * inch])
    t.setStyle(
        TableStyle(
            [
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, -1), (-1, -1), 12),
                ("TEXTCOLOR", (0, -1), (-1, -1), brand_color),
                ("LINEABOVE", (0, -1), (-1, -1), 1, brand_color),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(t)
    story.append(Spacer(1, 0.3 * inch))
    story.append(
        Paragraph(
            "Thank you for the opportunity to bid on this project. "
            "This proposal is valid for 30 days.",
            body_style,
        )
    )

    doc.build(story)
    return buffer.getvalue()


def _append_table(story: list, data: list, brand_color):
    n_cols = len(data[0])
    t = Table(data, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), brand_color),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#F1F5F9")]),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(t)


def create_proposal(
    project_id: str,
    project_name: str,
    client_name: str,
    estimate: EstimateResponse,
) -> tuple[str, str]:
    """
    Generate summary text + PDF, upload PDF to S3.
    Returns (pdf_url, summary_text).
    """
    summary = _generate_summary(project_name, client_name, estimate)
    pdf_bytes = generate_pdf(project_name, client_name, estimate, summary)

    key = f"proposals/{project_id}/{uuid.uuid4()}.pdf"
    pdf_url = upload_bytes(pdf_bytes, key, content_type="application/pdf")
    return pdf_url, summary
