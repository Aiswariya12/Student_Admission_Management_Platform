package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service
public class OfferPdfService {
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm 'IST'")
        .withZone(ZoneId.of("Asia/Kolkata"));

    public byte[] generateAdmissionLetterPdf(
        ApplicantProfile profile,
        Application app,
        SeatAllocation alloc,
        FeePayment paidPayment
    ) {
        List<String> commands = new ArrayList<>();

        // Top Institutional Header Banner (Royal Blue)
        commands.add("0.145 0.388 0.922 rg");
        commands.add("40 715 515 80 re f");

        // Outer border frame
        commands.add("0.75 0.85 0.98 RG 1.2 w");
        commands.add("40 48 515 747 re S");

        // Header White Typography
        commands.add("1 1 1 rg");
        addText(commands, "F2", 16, 56, 765, "EDUADMIT ADMISSION PLATFORM");
        addText(commands, "F1", 10, 56, 747, "BPUT  |  Hi-Tech Institute of Technology  |  Academic Cycle " + app.getCycle().getYearLabel());
        addText(commands, "F2", 11, 56, 728, "OFFICIAL PROVISIONAL ADMISSION & SEAT ALLOTMENT LETTER");

        // Status Pill Box
        boolean enrolled = paidPayment != null;
        commands.add(enrolled ? "0.063 0.725 0.506 rg" : "0.961 0.620 0.043 rg");
        commands.add("405 740 135 24 re f");
        commands.add("1 1 1 rg");
        addText(commands, "F2", 9.5f, 417, 749, enrolled ? "OFFICIALLY ENROLLED" : "PROVISIONAL OFFER");

        // Candidate & Application Info Section
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F2", 11, 56, 686, "1. CANDIDATE & MERIT CREDENTIALS");
        commands.add("0.88 0.92 0.98 RG 0.8 w 56 679 m 539 679 l S");

        addKeyValue(commands, 56, 660, "Candidate Name:", profile.getFullName());
        addKeyValue(commands, 315, 660, "Application No:", app.getApplicationNo());
        addKeyValue(commands, 56, 642, "Reservation Category:", profile.getCategory().name());
        addKeyValue(commands, 315, 642, "Merit Rank:", app.getMeritRank() != null ? "#" + app.getMeritRank() : "Pending");
        addKeyValue(commands, 56, 624, "Class XII Aggregate:", profile.getBoardXiiPct() + "% (" + profile.getStream() + ")");
        addKeyValue(commands, 315, 624, "Composite Merit Score:", (app.getCompositeScore() != null ? app.getCompositeScore() : "0.0") + " / 100");
        addKeyValue(commands, 56, 606, "Entrance Examination:", profile.getEntranceExam() + " (" + profile.getEntrancePct() + "%ile)");
        addKeyValue(commands, 315, 606, "Application Status:", app.getStatus().name());

        // Seat Allotment Box
        commands.add("0.937 0.965 1.000 rg");
        commands.add("56 488 483 96 re f");
        commands.add("0.145 0.388 0.922 RG 1 w 56 488 483 96 re S");

        commands.add("0.114 0.306 0.847 rg");
        addText(commands, "F2", 11, 70, 564, "2. ALLOTTED ACADEMIC PROGRAM & STATUTORY QUOTA");
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F2", 13, 70, 542, alloc.getProgram().getCode() + " - " + alloc.getProgram().getTitle());
        addText(commands, "F1", 10, 70, 524, "Department: " + alloc.getProgram().getDepartment() + "  |  Duration: " + alloc.getProgram().getDurationYears() + " Years");
        addText(commands, "F1", 10, 70, 508, "Allotted Quota: " + alloc.getQuota().getCategory().name() + "  |  Round: " + alloc.getRoundNo() + "  |  Allocation Status: " + alloc.getStatus().name());
        addText(commands, "F2", 10, 70, 494, "Annual Tuition Fee: INR " + String.format("%,d", alloc.getProgram().getAnnualFee()) + ".00");

        // Fee Payment & Receipt Section
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F2", 11, 56, 456, "3. TUITION FEE RECONCILIATION & DIGITAL RECEIPT");
        commands.add("0.88 0.92 0.98 RG 0.8 w 56 449 m 539 449 l S");

        if (paidPayment != null) {
            addKeyValue(commands, 56, 430, "Receipt Number:", safe(paidPayment.getReceiptNo()));
            addKeyValue(commands, 315, 430, "Payment Status:", paidPayment.getStatus().name() + " (HMAC Verified)");
            addKeyValue(commands, 56, 412, "Gateway Order ID:", safe(paidPayment.getGatewayOrderId()));
            addKeyValue(commands, 315, 412, "Gateway Payment ID:", safe(paidPayment.getGatewayPaymentId()));
            addKeyValue(commands, 56, 394, "Amount Reconciled:", "INR " + String.format("%,d", paidPayment.getAmount()) + ".00");
            addKeyValue(commands, 315, 394, "Confirmed Timestamp:", paidPayment.getPaidAt() != null ? DATE_FMT.format(paidPayment.getPaidAt()) : "-");
        } else {
            addText(commands, "F1", 10, 56, 428, "Seat allotment is currently provisional. Please complete tuition fee payment before the confirmation deadline.");
            if (alloc.getExpiresAt() != null) {
                addText(commands, "F2", 10, 56, 410, "72-Hour Seat Lock Expires: " + DATE_FMT.format(alloc.getExpiresAt()));
            }
        }

        // Declaration & Institutional Verification Footer
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F2", 11, 56, 355, "4. ADMISSION INSTRUCTIONS & CRYPTOGRAPHIC AUDIT");
        commands.add("0.88 0.92 0.98 RG 0.8 w 56 348 m 539 348 l S");
        addText(commands, "F1", 9.5f, 56, 330, "- All academic documents have been verified against institutional scrutiny norms (SHA-256 hashed).");
        addText(commands, "F1", 9.5f, 56, 314, "- Present this letter along with original certificates and your QR Digital Student ID during physical reporting.");
        addText(commands, "F1", 9.5f, 56, 298, "- This document is system-generated by the EduAdmit Java 17 + Spring Boot Platform and requires no wet signature.");

        String verificationRef = "EDU-VERIFY-" + app.getApplicationNo() + "-R" + alloc.getRoundNo()
            + (paidPayment != null && paidPayment.getReceiptNo() != null ? "-" + paidPayment.getReceiptNo() : "");
        commands.add("0.945 0.961 0.976 rg");
        commands.add("56 120 483 46 re f");
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F3", 9.5f, 70, 146, "DIGITAL VERIFICATION REF: " + verificationRef);
        addText(commands, "F1", 8.5f, 70, 130, "Generated via EduAdmit PDF Engine  |  Cycle " + app.getCycle().getYearLabel() + "  |  DPDP Act Compliant");

        String stream = String.join("\n", commands);
        return buildSinglePagePdf(stream);
    }

    private void addKeyValue(List<String> cmds, float x, float y, String label, String value) {
        cmds.add("0.39 0.45 0.54 rg");
        addText(cmds, "F1", 9.5f, x, y, label);
        cmds.add("0.06 0.09 0.16 rg");
        addText(cmds, "F2", 10, x + 115, y, value);
    }

    private void addText(List<String> cmds, String fontKey, float size, float x, float y, String text) {
        cmds.add("BT");
        cmds.add("/" + fontKey + " " + size + " Tf");
        cmds.add(String.format("%.2f %.2f Td", x, y));
        cmds.add("(" + escapePdf(text) + ") Tj");
        cmds.add("ET");
    }

    private String escapePdf(String raw) {
        String ascii = raw == null ? "" : raw
            .replace("\u2022", "-")
            .replace("\u2014", "-")
            .replace("\u20B9", "INR ");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < ascii.length(); i++) {
            char c = ascii.charAt(i);
            if (c == '\\' || c == '(' || c == ')') {
                sb.append('\\').append(c);
            } else if (c >= 32 && c <= 126) {
                sb.append(c);
            } else {
                sb.append(' ');
            }
        }
        return sb.toString();
    }

    private String safe(String s) {
        return s != null && !s.isBlank() ? s : "-";
    }

    private byte[] buildSinglePagePdf(String contentStream) {
        byte[] streamBytes = contentStream.getBytes(StandardCharsets.ISO_8859_1);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        List<Integer> offsets = new ArrayList<>();

        writeAscii(out, "%PDF-1.4\n");

        // 1: Catalog
        offsets.add(out.size());
        writeAscii(out, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

        // 2: Pages
        offsets.add(out.size());
        writeAscii(out, "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

        // 3: Page (A4 595 x 842 pt)
        offsets.add(out.size());
        writeAscii(out, "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            + "/Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>\nendobj\n");

        // 4-6: Standard Type1 Fonts
        offsets.add(out.size());
        writeAscii(out, "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
        offsets.add(out.size());
        writeAscii(out, "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");
        offsets.add(out.size());
        writeAscii(out, "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n");

        // 7: Content Stream
        offsets.add(out.size());
        writeAscii(out, "7 0 obj\n<< /Length " + streamBytes.length + " >>\nstream\n");
        out.writeBytes(streamBytes);
        writeAscii(out, "\nendstream\nendobj\n");

        int xrefPos = out.size();
        writeAscii(out, "xref\n0 " + (offsets.size() + 1) + "\n");
        writeAscii(out, "0000000000 65535 f \n");
        for (int off : offsets) {
            writeAscii(out, String.format("%010d 00000 n \n", off));
        }
        writeAscii(out, "trailer\n<< /Size " + (offsets.size() + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF\n");
        return out.toByteArray();
    }

    private void writeAscii(ByteArrayOutputStream out, String text) {
        out.writeBytes(text.getBytes(StandardCharsets.ISO_8859_1));
    }
}
