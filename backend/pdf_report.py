"""pdf_report.py — Generate clinical PDF report for a retinal scan."""

import io
import os
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    HRFlowable, Image as RLImage,
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT


DR_STAGE_COLORS_HEX = {
    0: colors.HexColor("#16a34a"),   # green
    1: colors.HexColor("#ca8a04"),   # yellow
    2: colors.HexColor("#ea580c"),   # orange
    3: colors.HexColor("#dc2626"),   # red
    4: colors.HexColor("#7f1d1d"),   # dark red
}

DR_LABELS = {
    0: "No Diabetic Retinopathy",
    1: "Mild Diabetic Retinopathy",
    2: "Moderate Diabetic Retinopathy",
    3: "Severe Diabetic Retinopathy",
    4: "Proliferative Diabetic Retinopathy",
}

DR_RECOMMENDATIONS = {
    0: "No treatment required at this time. Maintain good blood sugar and blood pressure control. Annual eye exam recommended.",
    1: "Monitor closely. Optimise blood glucose, blood pressure, and cholesterol. Follow-up eye exam in 6–12 months.",
    2: "Refer to ophthalmologist. Consider fluorescein angiography. Optimise systemic risk factors. Follow-up in 3–6 months.",
    3: "Urgent referral to ophthalmologist. Laser photocoagulation may be required. Follow-up within 1 month.",
    4: "Urgent treatment required. Refer immediately for vitreoretinal surgery evaluation and/or anti-VEGF therapy.",
}


def generate_report_pdf(
    scan,
    patient,
    doctor,
    static_dir: str,
) -> bytes:
    """
    Generate a clinical PDF report for a scan.

    Args:
        scan       : Scan ORM object
        patient    : Patient ORM object
        doctor     : User ORM object (doctor)
        static_dir : Directory where images are stored
    Returns:
        PDF as bytes
    """
    buf    = io.BytesIO()
    doc    = SimpleDocTemplate(buf, pagesize=A4,
                               leftMargin=2*cm, rightMargin=2*cm,
                               topMargin=2*cm, bottomMargin=2*cm)
    styles = getSampleStyleSheet()
    story  = []

    # ── Header ────────────────────────────────────────────────
    title_style = ParagraphStyle("Title", parent=styles["Heading1"],
                                 fontSize=22, textColor=colors.HexColor("#1e3a5f"),
                                 alignment=TA_CENTER, spaceAfter=4)
    sub_style   = ParagraphStyle("Sub", parent=styles["Normal"],
                                 fontSize=10, textColor=colors.grey,
                                 alignment=TA_CENTER, spaceAfter=2)

    story.append(Paragraph("RetinaSense", title_style))
    story.append(Paragraph("AI-Powered Diabetic Retinopathy Diagnostic Report", sub_style))
    story.append(Paragraph(f"Generated: {datetime.utcnow().strftime('%B %d, %Y %H:%M UTC')}", sub_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#1e3a5f"), spaceAfter=12))

    # ── Patient & Doctor Info ─────────────────────────────────
    info_data = [
        ["Patient Name", patient.name,  "Consulting Doctor", doctor.name],
        ["Date of Birth", patient.dob or "N/A", "Specialization", doctor.specialization or "Ophthalmologist"],
        ["Diabetes Type", patient.diabetes_type or "N/A", "Scan Date", scan.created_at.strftime("%d %b %Y")],
        ["Contact", patient.contact or "N/A", "Report ID", f"RS-{scan.id:05d}"],
    ]
    info_table = Table(info_data, colWidths=[4*cm, 6*cm, 4*cm, 6*cm])
    info_table.setStyle(TableStyle([
        ("FONTNAME",  (0,0), (-1,-1), "Helvetica"),
        ("FONTNAME",  (0,0), (0,-1), "Helvetica-Bold"),
        ("FONTNAME",  (2,0), (2,-1), "Helvetica-Bold"),
        ("FONTSIZE",  (0,0), (-1,-1), 9),
        ("BACKGROUND",(0,0), (-1,0), colors.HexColor("#f0f4f8")),
        ("ROWBACKGROUNDS", (0,0), (-1,-1), [colors.white, colors.HexColor("#f9fbfd")]),
        ("GRID",      (0,0), (-1,-1), 0.5, colors.HexColor("#d1d5db")),
        ("PADDING",   (0,0), (-1,-1), 5),
    ]))
    story.append(info_table)
    story.append(Spacer(1, 16))

    # ── Diagnosis Result ──────────────────────────────────────
    stage       = scan.dr_stage
    label       = DR_LABELS[stage]
    stage_color = DR_STAGE_COLORS_HEX[stage]
    conf        = scan.confidence

    diag_style = ParagraphStyle("DiagHead", parent=styles["Heading2"],
                                fontSize=14, textColor=colors.HexColor("#1e3a5f"))
    story.append(Paragraph("AI Diagnosis Result", diag_style))

    result_data = [
        [f"DR Stage {stage}", label],
    ]
    result_table = Table([[f"Stage {stage}", label]],
                          colWidths=[4*cm, 14*cm])
    result_table.setStyle(TableStyle([
        ("BACKGROUND",  (0,0), (0,0), stage_color),
        ("TEXTCOLOR",   (0,0), (0,0), colors.white),
        ("BACKGROUND",  (1,0), (1,0), colors.HexColor("#f0f4f8")),
        ("FONTNAME",    (0,0), (-1,-1), "Helvetica-Bold"),
        ("FONTSIZE",    (0,0), (-1,-1), 11),
        ("ALIGN",       (0,0), (-1,-1), "CENTER"),
        ("VALIGN",      (0,0), (-1,-1), "MIDDLE"),
        ("ROWHEIGHT",   (0,0), (-1,-1), 30),
        ("GRID",        (0,0), (-1,-1), 0.5, colors.white),
        ("PADDING",     (0,0), (-1,-1), 8),
    ]))
    story.append(result_table)
    story.append(Spacer(1, 12))

    # ── Retinal Images ────────────────────────────────────────
    img_paths = []
    if scan.image_path and os.path.exists(os.path.join(static_dir, scan.image_path)):
        img_paths.append((os.path.join(static_dir, scan.image_path), "Original Fundus Image"))
    if scan.heatmap_path and os.path.exists(os.path.join(static_dir, scan.heatmap_path)):
        img_paths.append((os.path.join(static_dir, scan.heatmap_path), "Grad-CAM Heatmap"))

    if img_paths:
        story.append(Paragraph("Retinal Scan Images", diag_style))
        img_row = []
        cap_row = []
        for path, caption in img_paths:
            try:
                img_row.append(RLImage(path, width=7*cm, height=7*cm))
                cap_row.append(Paragraph(caption, ParagraphStyle("Cap", alignment=TA_CENTER, fontSize=9)))
            except Exception:
                pass
        if img_row:
            story.append(Table([img_row, cap_row], colWidths=[9*cm]*len(img_row)))
            story.append(Spacer(1, 12))

    # ── Recommendation ────────────────────────────────────────
    story.append(Paragraph("Clinical Recommendation", diag_style))
    rec_box = Table([[Paragraph(DR_RECOMMENDATIONS[stage], styles["Normal"])]],
                     colWidths=[17*cm])
    rec_box.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,-1), colors.HexColor("#fef9c3") if stage < 3 else colors.HexColor("#fee2e2")),
        ("GRID",       (0,0), (-1,-1), 1, stage_color),
        ("PADDING",    (0,0), (-1,-1), 10),
    ]))
    story.append(rec_box)
    story.append(Spacer(1, 16))

    # ── Disclaimer ────────────────────────────────────────────
    story.append(HRFlowable(width="100%", thickness=1, color=colors.grey))
    disclaimer = ("This report is generated by an AI system and is intended to assist "
                  "clinical decision-making only. It is not a substitute for professional "
                  "medical judgment. Final diagnosis and treatment decisions must be made "
                  "by a qualified ophthalmologist.")
    story.append(Spacer(1, 6))
    story.append(Paragraph(disclaimer,
                            ParagraphStyle("Disclaimer", fontSize=8,
                                           textColor=colors.grey, alignment=TA_CENTER)))

    doc.build(story)
    buf.seek(0)
    return buf.read()
