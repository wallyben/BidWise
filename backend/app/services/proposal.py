"""
Proposal generation service.
- Uses OpenAI GPT-4 to write a professional summary.
- Uses ReportLab to generate a PDF.
"""
import io
import logging
from datetime import date
from typing import Optional, List

from app.core.config import settings
from app.models.project import Project, TakeoffItem

logger = logging.getLogger(__name__)


def generate_proposal_text(project: Project, items: List[TakeoffItem]) -> str:
    """
    Call OpenAI GPT-4 to write a professional project summary.
    Falls back to a template if the API key is not configured.
    """
    if not settings.OPENAI_API_KEY:
        logger.warning("OpenAI API key not set; using template proposal text.")
        return _template_proposal(project)

    from openai import OpenAI

    client = OpenAI(api_key=settings.OPENAI_API_KEY)

    item_summary = "\n".join(
        f"- {item.description}: {item.quantity:.0f} {item.unit} "
        f"(material: ${item.total_material_cost or 0:.2f}, "
        f"labor: {item.total_labor_hours or 0:.1f} hrs)"
        for item in items
    )

    prompt = f"""You are a professional estimator writing a bid proposal for a trade contractor.
Write a concise, professional project summary (3–4 paragraphs) for the following project:

Project: {project.name}
Client: {project.client_name or 'N/A'}
Address: {project.address or 'N/A'}
Trade: {project.trade_type or 'general'}
Estimated Grand Total: ${project.grand_total or 0:,.2f}

Scope of Work Items:
{item_summary}

Write in a professional tone suitable for a contractor bid. Highlight the scope, quality of work,
and value provided. Do not include pricing details (those appear in the itemized table).
"""

    response = client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=600,
        temperature=0.7,
    )
    return response.choices[0].message.content.strip()


def _template_proposal(project: Project) -> str:
    return f"""We are pleased to submit this proposal for {project.name} on behalf of {project.company_name if hasattr(project, 'company_name') else 'our company'}.

Our team of licensed {project.trade_type or 'trade'} professionals will complete the outlined scope of work to the highest industry standards, fully compliant with all applicable codes and regulations.

All materials specified are first-quality and sourced from trusted suppliers. Our pricing includes full labor, materials, and project coordination. We stand behind our work with a one-year workmanship warranty.

We look forward to the opportunity to serve {project.client_name or 'your organization'} and deliver a successful project on time and within budget. Please do not hesitate to contact us with any questions."""


def generate_proposal_pdf(
    project: Project,
    items: List[TakeoffItem],
    proposal_text: str,
) -> bytes:
    """
    Generate a professional PDF proposal using ReportLab.
    Returns PDF as bytes.
    """
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import inch
        from reportlab.lib import colors
        from reportlab.platypus import (
            SimpleDocTemplate,
            Paragraph,
            Spacer,
            Table,
            TableStyle,
            HRFlowable,
        )
        from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
    except ImportError:
        logger.error("reportlab not installed; cannot generate PDF")
        raise RuntimeError("PDF generation requires reportlab: pip install reportlab")

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=0.75 * inch,
        leftMargin=0.75 * inch,
        topMargin=1 * inch,
        bottomMargin=1 * inch,
    )

    styles = getSampleStyleSheet()
    primary_color = colors.HexColor("#1E3A5F")
    accent_color = colors.HexColor("#2E86DE")

    title_style = ParagraphStyle(
        "TitleStyle", parent=styles["Title"], textColor=primary_color, fontSize=22, spaceAfter=6
    )
    subtitle_style = ParagraphStyle(
        "SubtitleStyle", parent=styles["Normal"], textColor=accent_color, fontSize=12, spaceAfter=4
    )
    heading_style = ParagraphStyle(
        "HeadingStyle", parent=styles["Heading2"], textColor=primary_color, spaceAfter=6
    )
    body_style = ParagraphStyle(
        "BodyStyle", parent=styles["Normal"], fontSize=10, leading=14, spaceAfter=6
    )

    story = []

    # Header
    story.append(Paragraph("BidWise Proposal", title_style))
    story.append(Paragraph("Turn blueprints into bids. Instantly.", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=2, color=primary_color))
    story.append(Spacer(1, 0.2 * inch))

    # Project info table
    info_data = [
        ["Project:", project.name, "Date:", date.today().strftime("%B %d, %Y")],
        ["Client:", project.client_name or "—", "Trade:", (project.trade_type or "General").title()],
        ["Address:", project.address or "—", "Status:", "PROPOSAL"],
    ]
    info_table = Table(info_data, colWidths=[1 * inch, 2.5 * inch, 1 * inch, 2.5 * inch])
    info_table.setStyle(
        TableStyle([
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("TEXTCOLOR", (0, 0), (0, -1), primary_color),
            ("TEXTCOLOR", (2, 0), (2, -1), primary_color),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ])
    )
    story.append(info_table)
    story.append(Spacer(1, 0.2 * inch))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.lightgrey))
    story.append(Spacer(1, 0.2 * inch))

    # Project summary
    story.append(Paragraph("Project Summary", heading_style))
    for para in proposal_text.split("\n\n"):
        if para.strip():
            story.append(Paragraph(para.strip(), body_style))
    story.append(Spacer(1, 0.2 * inch))

    # Itemized cost table
    story.append(Paragraph("Itemized Cost Breakdown", heading_style))

    table_data = [
        ["Item", "Qty", "Unit", "Unit Cost", "Material", "Labor Hrs", "Labor Cost"],
    ]
    for item in items:
        labor_cost = (item.total_labor_hours or 0) * float(
            getattr(project, "_labor_rate", 75.0)
        )
        table_data.append([
            item.description or item.item_class,
            f"{item.quantity:.1f}",
            item.unit,
            f"${item.unit_material_cost or 0:.2f}",
            f"${item.total_material_cost or 0:,.2f}",
            f"{item.total_labor_hours or 0:.1f}",
            f"${labor_cost:,.2f}",
        ])

    col_widths = [2.2 * inch, 0.5 * inch, 0.6 * inch, 0.9 * inch, 0.9 * inch, 0.8 * inch, 0.9 * inch]
    cost_table = Table(table_data, colWidths=col_widths)
    cost_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), primary_color),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F0F4F8")]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
        ])
    )
    story.append(cost_table)
    story.append(Spacer(1, 0.2 * inch))

    # Totals
    markup_amount = (project.grand_total or 0) - (
        (project.material_total or 0) + (project.labor_total or 0)
    )
    totals_data = [
        ["", "Material Subtotal:", f"${project.material_total or 0:,.2f}"],
        ["", "Labor Subtotal:", f"${project.labor_total or 0:,.2f}"],
        ["", f"Markup ({project.markup_percent:.0f}%):", f"${markup_amount:,.2f}"],
        ["", "GRAND TOTAL:", f"${project.grand_total or 0:,.2f}"],
    ]
    totals_table = Table(totals_data, colWidths=[4.5 * inch, 1.5 * inch, 1.0 * inch])
    totals_table.setStyle(
        TableStyle([
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
            ("FONTNAME", (1, 3), (-1, 3), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
            ("LINEABOVE", (1, 3), (-1, 3), 1.5, primary_color),
            ("TEXTCOLOR", (1, 3), (-1, 3), primary_color),
            ("FONTSIZE", (1, 3), (-1, 3), 12),
        ])
    )
    story.append(totals_table)
    story.append(Spacer(1, 0.4 * inch))

    # Footer
    story.append(HRFlowable(width="100%", thickness=1, color=colors.lightgrey))
    story.append(Spacer(1, 0.1 * inch))
    story.append(
        Paragraph(
            "Generated by BidWise · Proposal valid for 30 days · "
            "All prices subject to material availability.",
            ParagraphStyle("footer", parent=styles["Normal"], fontSize=8, textColor=colors.grey),
        )
    )

    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()
