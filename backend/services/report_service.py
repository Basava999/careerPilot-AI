"""PDF Career Report export service powered by fpdf2 with Latin-1 safety."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fpdf import FPDF, XPos, YPos

from schemas import (
    EligibilityResult,
    ResumeStrength,
    RoadmapResponse,
    SkillGapItem,
    StudentProfile,
)


def _latin1_safe(text: object) -> str:
    if text is None:
        return "N/A"
    s = str(text)
    replacements = {
        "\u2014": "-",
        "\u2013": "-",
        "\u2192": "->",
        "\u2265": ">=",
        "\u2264": "<=",
        "\u2022": "*",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u00a0": " ",
    }
    for src, dst in replacements.items():
        s = s.replace(src, dst)
    return s.encode("latin-1", errors="replace").decode("latin-1")


def generate_career_report_pdf(
    *,
    student: StudentProfile,
    resume_strength: ResumeStrength,
    eligibility_results: list[EligibilityResult],
    skill_gaps: list[SkillGapItem],
    roadmap: Optional[RoadmapResponse],
    mode: str,
) -> bytes:
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header Banner
    pdf.set_fill_color(10, 15, 30)
    pdf.rect(0, 0, 210, 34, style="F")
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_xy(14, 9)
    pdf.cell(0, 8, _latin1_safe("CareerPilot AI - Multi-Agent Career Readiness Report"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(148, 163, 184)
    pdf.set_x(14)
    generated_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    pdf.cell(
        0,
        6,
        _latin1_safe(f"Generated: {generated_str} | Engine Mode: {mode} | Fictional Demo Dataset"),
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    pdf.ln(10)
    pdf.set_text_color(15, 23, 42)

    # Section 1: Student Profile & Resume Strength
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, _latin1_safe("1. Candidate Profile & Resume Strength"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_draw_color(203, 213, 225)
    pdf.line(14, pdf.get_y(), 196, pdf.get_y())
    pdf.ln(3)

    pdf.set_font("Helvetica", "", 10)
    profile_lines = [
        f"Name: {student.name or 'Unknown'} | Degree: {student.degree or 'Unknown'} | Branch: {student.branch or 'Unknown'}",
        f"CGPA: {student.cgpa if student.cgpa is not None else 'Unknown'} | Active Backlogs: {student.backlogs if student.backlogs is not None else 'Unknown'} | Target Role: {student.preferred_role or 'All'}",
        f"Skills: {', '.join(student.skills) if student.skills else 'None listed'}",
        f"Projects: {', '.join(student.projects) if student.projects else 'None listed'}",
        f"Resume Strength Score: {resume_strength.score}/100 ({resume_strength.tier})",
    ]
    for line in profile_lines:
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(pdf.epw, 5.5, _latin1_safe(line))
    pdf.ln(4)

    # Section 2: Executive Eligibility Summary
    eligible_list = [e for e in eligibility_results if e.eligible]
    avg_match = (
        round(sum(e.skill_match_percentage for e in eligibility_results) / len(eligibility_results), 1)
        if eligibility_results
        else 0.0
    )
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, _latin1_safe("2. Eligibility & Company Comparison (Fictional Demo Jobs)"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.line(14, pdf.get_y(), 196, pdf.get_y())
    pdf.ln(3)

    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(
        0,
        6,
        _latin1_safe(
            f"Summary: {len(eligible_list)} of {len(eligibility_results)} roles eligible | Average Skill Match: {avg_match}%"
        ),
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )
    pdf.ln(2)

    # Table Header
    pdf.set_fill_color(241, 245, 249)
    pdf.set_font("Helvetica", "B", 8.5)
    col_w = [48, 42, 22, 22, 48]
    headers = ["Company", "Role", "Match %", "Status", "Missing Skills"]
    for w, h in zip(col_w, headers):
        pdf.cell(w, 7, _latin1_safe(h), border=1, fill=True)
    pdf.ln()

    pdf.set_font("Helvetica", "", 8)
    for res in eligibility_results[:15]:
        status_label = "ELIGIBLE" if res.eligible else "INELIGIBLE"
        missing_str = ", ".join(res.missing_skills[:3]) if res.missing_skills else "None"
        row_vals = [
            res.company_name[:26],
            res.role[:23],
            f"{res.skill_match_percentage:.0f}%",
            status_label,
            missing_str[:26],
        ]
        for w, val in zip(col_w, row_vals):
            pdf.cell(w, 6.5, _latin1_safe(val), border=1)
        pdf.ln()

    pdf.ln(5)

    # Section 3: Prioritized Skill Gaps
    missing_gaps = [g for g in skill_gaps if not g.student_has]
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, _latin1_safe("3. Priority Skill Gaps"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.line(14, pdf.get_y(), 196, pdf.get_y())
    pdf.ln(3)

    pdf.set_font("Helvetica", "", 9.5)
    if not missing_gaps:
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(pdf.epw, 5.5, _latin1_safe("No missing required skills detected across evaluated roles."))
    else:
        for gap in missing_gaps[:8]:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(
                pdf.epw,
                5.5,
                _latin1_safe(
                    f"- {gap.skill} [{gap.priority} Priority]: Required by {gap.demand_count} role(s) "
                    f"({', '.join(gap.companies_requiring[:3])})"
                ),
            )
    pdf.ln(4)

    # Section 4: 7-Day Preparation Sprint
    if roadmap and roadmap.seven_day_plan:
        pdf.set_font("Helvetica", "B", 13)
        pdf.cell(0, 8, _latin1_safe(f"4. 7-Day Preparation Sprint ({roadmap.target_role})"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.line(14, pdf.get_y(), 196, pdf.get_y())
        pdf.ln(3)
        pdf.set_font("Helvetica", "", 9.5)
        for task in roadmap.seven_day_plan:
            mark = "[x]" if task.completed else "[ ]"
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(
                pdf.epw,
                5.5,
                _latin1_safe(
                    f"{mark} {task.day_label}: {task.title} ({task.estimated_minutes} min) - {task.description}"
                ),
            )

    pdf.ln(4)
    pdf.set_font("Helvetica", "I", 8)
    pdf.set_text_color(100, 116, 139)
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(
        pdf.epw,
        4.5,
        _latin1_safe(
            "Disclaimer: All company profiles and job criteria in CareerPilot AI are fictional demonstration "
            "data created for academic evaluation of multi-agent AI orchestration."
        ),
    )

    out = pdf.output()
    return bytes(out)
