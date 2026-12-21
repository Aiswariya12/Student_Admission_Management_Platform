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
        return generateAdmissionLetterPdf(profile, app, alloc, paidPayment, null);
    }

    public byte[] generateAdmissionLetterPdf(
        ApplicantProfile profile,
        Application app,
        SeatAllocation alloc,
        FeePayment paidPayment,
        String verificationCode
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

        String verificationRef = (verificationCode != null && !verificationCode.isBlank())
            ? verificationCode
            : "EDU-VERIFY-" + app.getApplicationNo() + "-R" + alloc.getRoundNo()
                + (paidPayment != null && paidPayment.getReceiptNo() != null ? "-" + paidPayment.getReceiptNo() : "");
        commands.add("0.945 0.961 0.976 rg");
        commands.add("56 120 483 46 re f");
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F3", 9.5f, 70, 146, "QR & LETTER VERIFICATION CODE: " + verificationRef);
        addText(commands, "F1", 8.5f, 70, 130, "Scan QR or verify at /verify-letter?code=" + verificationRef + "  |  Cycle " + app.getCycle().getYearLabel());

        String stream = String.join("\n", commands);
        return buildSinglePagePdf(stream);
    }

    public byte[] generatePaymentReceiptPdf(FeePayment fee) {
        Application app = fee.getApplication();
        ApplicantProfile profile = app.getApplicant();
        SeatAllocation alloc = fee.getAllocation();
        boolean isAppFee = fee.getFeeType() == Enums.FeeTypeEnum.APPLICATION_FEE || alloc == null;

        List<String> commands = new ArrayList<>();
        commands.add("0.145 0.388 0.922 rg");
        commands.add("40 725 515 70 re f");
        commands.add("0.75 0.85 0.98 RG 1.2 w");
        commands.add("40 100 515 695 re S");

        commands.add("1 1 1 rg");
        addText(commands, "F2", 16, 56, 768, "EDUADMIT OFFICIAL PAYMENT RECEIPT");
        addText(commands, "F1", 10, 56, 748, "BPUT  |  Hi-Tech Institute of Technology  |  Cycle " + app.getCycle().getYearLabel());

        commands.add("0.063 0.725 0.506 rg");
        commands.add("415 745 125 22 re f");
        commands.add("1 1 1 rg");
        addText(commands, "F2", 9.5f, 430, 752, "PAYMENT VERIFIED");

        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F2", 11, 56, 692, "AUTOMATIC TAX & FEE TRANSACTION RECEIPT");
        commands.add("0.88 0.92 0.98 RG 0.8 w 56 685 m 539 685 l S");

        addKeyValue(commands, 56, 662, "Receipt No:", safe(fee.getReceiptNo()));
        addKeyValue(commands, 315, 662, "Payment Status:", fee.getStatus().name());
        addKeyValue(commands, 56, 642, "Fee Category:", isAppFee ? "Application Fee" : "Admission Tuition Fee");
        addKeyValue(commands, 315, 642, "Payment Method:", safe(fee.getPaymentMethod()));
        addKeyValue(commands, 56, 622, "Applicant Name:", profile.getFullName());
        addKeyValue(commands, 315, 622, "Application No:", app.getApplicationNo());
        addKeyValue(commands, 56, 602, "Gateway Order ID:", fee.getGatewayOrderId());
        addKeyValue(commands, 315, 602, "Gateway Payment ID:", safe(fee.getGatewayPaymentId()));
        addKeyValue(commands, 56, 582, "Paid Timestamp:", fee.getPaidAt() != null ? DATE_FMT.format(fee.getPaidAt()) : "-");
        addKeyValue(commands, 315, 582, "Quota Category:", alloc != null ? alloc.getQuota().getCategory().name() : profile.getCategory().name());

        commands.add("0.937 0.965 1.000 rg");
        commands.add("56 490 483 68 re f");
        commands.add("0.145 0.388 0.922 RG 1 w 56 490 483 68 re S");
        commands.add("0.114 0.306 0.847 rg");
        addText(commands, "F2", 10.5f, 70, 538, isAppFee ? "APPLICATION PROCESSING FEE SETTLED" : "ALLOTTED PROGRAM: " + alloc.getProgram().getCode() + " - " + alloc.getProgram().getTitle());
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F2", 14, 70, 512, "TOTAL AMOUNT PAID: INR " + String.format("%,d", fee.getAmount()) + ".00");

        commands.add("0.945 0.961 0.976 rg");
        commands.add("56 150 483 46 re f");
        commands.add("0.059 0.090 0.165 rg");
        addText(commands, "F3", 9.5f, 70, 176, "HMAC-SHA256 WEBHOOK RECONCILED RECEIPT: " + safe(fee.getReceiptNo()));
        addText(commands, "F1", 8.5f, 70, 160, "Computer-generated institutional receipt. Retain for counseling and admission verification.");

        return buildSinglePagePdf(String.join("\n", commands));
    }

    public byte[] generateTableReportPdf(
        String title,
        String subtitle,
        List<String> headers,
        List<List<String>> rows
    ) {
        int rowsPerPage = 20;
        int totalPages = Math.max(1, (int) Math.ceil(rows.size() / (double) rowsPerPage));
        List<String> pageStreams = new ArrayList<>();

        int colCount = Math.max(1, headers.size());
        float tableLeft = 36f;
        float tableWidth = 770f;
        float colWidth = tableWidth / colCount;
        int maxChars = Math.max(8, (int) (colWidth / 5.2f));

        for (int page = 0; page < totalPages; page++) {
            List<String> cmds = new ArrayList<>();
            cmds.add("0.145 0.388 0.922 rg");
            cmds.add("36 520 770 48 re f");
            cmds.add("0.75 0.85 0.98 RG 1.0 w 36 32 770 536 re S");
            cmds.add("1 1 1 rg");
            addText(cmds, "F2", 14, 50, 546, "EDUADMIT INSTITUTIONAL REPORT - " + title);
            addText(cmds, "F1", 9, 50, 530, subtitle + "   |   Page " + (page + 1) + " of " + totalPages);

            float headerY = 492f;
            cmds.add("0.92 0.95 1.0 rg");
            cmds.add(String.format("%.2f %.2f %.2f 22 re f", tableLeft, headerY - 6, tableWidth));
            cmds.add("0.114 0.306 0.847 rg");
            for (int c = 0; c < headers.size(); c++) {
                float x = tableLeft + 6 + c * colWidth;
                addText(cmds, "F2", 8f, x, headerY, clip(headers.get(c), maxChars));
            }

            int start = page * rowsPerPage;
            int end = Math.min(rows.size(), start + rowsPerPage);
            float y = headerY - 22;
            for (int r = start; r < end; r++) {
                if ((r - start) % 2 == 1) {
                    cmds.add("0.97 0.98 0.99 rg");
                    cmds.add(String.format("%.2f %.2f %.2f 19 re f", tableLeft, y - 5, tableWidth));
                }
                cmds.add("0.059 0.090 0.165 rg");
                List<String> row = rows.get(r);
                for (int c = 0; c < colCount; c++) {
                    String val = c < row.size() && row.get(c) != null ? row.get(c) : "-";
                    float x = tableLeft + 6 + c * colWidth;
                    addText(cmds, "F1", 7.8f, x, y, clip(val, maxChars));
                }
                cmds.add("0.90 0.93 0.97 RG 0.4 w " + tableLeft + " " + (y - 5) + " m " + (tableLeft + tableWidth) + " " + (y - 5) + " l S");
                y -= 20;
            }

            if (rows.isEmpty()) {
                cmds.add("0.39 0.45 0.54 rg");
                addText(cmds, "F1", 10, 50, headerY - 30, "No records matched the active admission cycle for this report.");
            }

            cmds.add("0.39 0.45 0.54 rg");
            addText(cmds, "F1", 8, 50, 44, "Generated by EduAdmit Reporting Engine  |  Total Rows: " + rows.size());
            pageStreams.add(String.join("\n", cmds));
        }

        return buildMultiPageLandscapePdf(pageStreams);
    }

    private String clip(String val, int maxLen) {
        if (val == null) return "-";
        if (val.length() <= maxLen) return val;
        return val.substring(0, Math.max(1, maxLen - 2)) + "..";
    }

    private byte[] buildMultiPageLandscapePdf(List<String> contentStreams) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        List<Integer> offsets = new ArrayList<>();
        int n = contentStreams.size();
        // Object IDs: 1=Catalog, 2=Pages, 3=F1, 4=F2, 5=F3, then pairs (pageObj, contentObj)
        writeAscii(out, "%PDF-1.4\n");

        offsets.add(out.size());
        writeAscii(out, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

        StringBuilder kids = new StringBuilder("[");
        for (int i = 0; i < n; i++) {
            int pageObjId = 6 + i * 2;
            if (i > 0) kids.append(" ");
            kids.append(pageObjId).append(" 0 R");
        }
        kids.append("]");
        offsets.add(out.size());
        writeAscii(out, "2 0 obj\n<< /Type /Pages /Kids " + kids + " /Count " + n + " >>\nendobj\n");

        offsets.add(out.size());
        writeAscii(out, "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
        offsets.add(out.size());
        writeAscii(out, "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");
        offsets.add(out.size());
        writeAscii(out, "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n");

        for (int i = 0; i < n; i++) {
            int contentObjId = 7 + i * 2;
            byte[] streamBytes = contentStreams.get(i).getBytes(StandardCharsets.ISO_8859_1);
            offsets.add(out.size());
            writeAscii(out, (6 + i * 2) + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] "
                + "/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents " + contentObjId + " 0 R >>\nendobj\n");
            offsets.add(out.size());
            writeAscii(out, contentObjId + " 0 obj\n<< /Length " + streamBytes.length + " >>\nstream\n");
            out.writeBytes(streamBytes);
            writeAscii(out, "\nendstream\nendobj\n");
        }

        int xrefPos = out.size();
        writeAscii(out, "xref\n0 " + (offsets.size() + 1) + "\n");
        writeAscii(out, "0000000000 65535 f \n");
        for (int off : offsets) {
            writeAscii(out, String.format("%010d 00000 n \n", off));
        }
        writeAscii(out, "trailer\n<< /Size " + (offsets.size() + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF\n");
        return out.toByteArray();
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
