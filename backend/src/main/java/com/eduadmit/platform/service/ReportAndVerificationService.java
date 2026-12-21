package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.SecurityUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class ReportAndVerificationService {
    private final AcademicCycleRepository cycleRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final ApplicationRepository appRepo;
    private final SeatAllocationRepository allocRepo;
    private final FeePaymentRepository paymentRepo;
    private final OfferPdfService offerPdfService;
    private final ObjectMapper objectMapper;
    private final String hmacSecret;

    public ReportAndVerificationService(
        AcademicCycleRepository cycleRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        ApplicationRepository appRepo,
        SeatAllocationRepository allocRepo,
        FeePaymentRepository paymentRepo,
        OfferPdfService offerPdfService,
        ObjectMapper objectMapper,
        @Value("${eduadmit.razorpay.webhook-secret:eduadmit-verify-secret}") String hmacSecret
    ) {
        this.cycleRepo = cycleRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.appRepo = appRepo;
        this.allocRepo = allocRepo;
        this.paymentRepo = paymentRepo;
        this.offerPdfService = offerPdfService;
        this.objectMapper = objectMapper;
        this.hmacSecret = hmacSecret;
    }

    public String computeVerificationCode(String applicationNo) {
        if (applicationNo == null || applicationNo.isBlank()) return "";
        String sig = SecurityUtils.signRazorpayPayload("LETTER:" + applicationNo.trim().toUpperCase(Locale.ROOT), hmacSecret);
        return "EDU-VRF-" + applicationNo.trim().toUpperCase(Locale.ROOT) + "-" + sig.substring(0, 8).toUpperCase(Locale.ROOT);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> verifyAdmissionLetter(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            throw new IllegalArgumentException("Verification code or Application No is required.");
        }
        String input = URLDecoder.decode(rawCode.trim(), StandardCharsets.UTF_8);
        // Support scanning full verification URL or legacy JSON QR payload
        if (input.contains("code=")) {
            int idx = input.indexOf("code=");
            String after = input.substring(idx + 5);
            int amp = after.indexOf('&');
            input = (amp >= 0 ? after.substring(0, amp) : after).trim();
        } else if (input.startsWith("{")) {
            try {
                JsonNode node = objectMapper.readTree(input);
                if (node.hasNonNull("verificationCode")) {
                    input = node.get("verificationCode").asText();
                } else if (node.hasNonNull("appNo")) {
                    input = node.get("appNo").asText();
                }
            } catch (Exception ignored) {}
        }

        String appNo = input;
        boolean signatureProvided = false;
        boolean signatureValid = true;
        if (input.toUpperCase(Locale.ROOT).startsWith("EDU-VRF-")) {
            signatureProvided = true;
            String body = input.substring("EDU-VRF-".length());
            int lastDash = body.lastIndexOf('-');
            if (lastDash <= 0) {
                throw new IllegalArgumentException("Malformed QR verification token.");
            }
            appNo = body.substring(0, lastDash);
            String expected = computeVerificationCode(appNo);
            signatureValid = expected.equalsIgnoreCase(input);
            if (!signatureValid) {
                throw new IllegalArgumentException("Cryptographic QR signature mismatch. Admission letter could not be verified.");
            }
        }

        final String lookupAppNo = appNo.trim().toUpperCase(Locale.ROOT);
        Application app = appRepo.findByApplicationNo(lookupAppNo)
            .orElseThrow(() -> new NoSuchElementException("No admission record found for reference: " + lookupAppNo));

        ApplicantProfile profile = app.getApplicant();
        SeatAllocation activeAlloc = allocRepo.findByApplication_AppIdOrderByAllocIdDesc(app.getAppId())
            .stream()
            .filter(a -> a.getStatus() == Enums.AllocStatusEnum.CONFIRMED || a.getStatus() == Enums.AllocStatusEnum.OFFERED)
            .findFirst()
            .orElse(null);

        FeePayment paidAdmission = paymentRepo.findByApplication_AppIdOrderByPayIdDesc(app.getAppId())
            .stream()
            .filter(fp -> fp.getFeeType() == Enums.FeeTypeEnum.ADMISSION_FEE && fp.getStatus() == Enums.PayStatusEnum.VERIFIED)
            .findFirst()
            .orElse(null);

        boolean authentic = signatureValid && (activeAlloc != null || app.getStatus() == Enums.AppStatusEnum.ENROLLED || app.getStatus() == Enums.AppStatusEnum.SEAT_ALLOTTED);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("verified", authentic);
        out.put("signature_verified", signatureProvided ? signatureValid : true);
        out.put("verification_code", computeVerificationCode(app.getApplicationNo()));
        out.put("application_no", app.getApplicationNo());
        out.put("candidate_name", profile.getFullName());
        out.put("category", profile.getCategory().name());
        out.put("cycle_year", app.getCycle().getYearLabel());
        out.put("application_status", app.getStatus().name());
        out.put("merit_rank", app.getMeritRank());
        out.put("composite_score", app.getCompositeScore());
        out.put("program_code", activeAlloc != null ? activeAlloc.getProgram().getCode() : app.getPref1Prog().getCode());
        out.put("program_title", activeAlloc != null ? activeAlloc.getProgram().getTitle() : app.getPref1Prog().getTitle());
        out.put("department", activeAlloc != null ? activeAlloc.getProgram().getDepartment() : app.getPref1Prog().getDepartment());
        out.put("allotted_quota", activeAlloc != null ? activeAlloc.getQuota().getCategory().name() : null);
        out.put("round_no", activeAlloc != null ? activeAlloc.getRoundNo() : null);
        out.put("allocation_status", activeAlloc != null ? activeAlloc.getStatus().name() : null);
        out.put("payment_receipt_no", paidAdmission != null ? paidAdmission.getReceiptNo() : null);
        out.put("paid_amount", paidAdmission != null ? paidAdmission.getAmount() : null);
        out.put("verified_at", Instant.now().toString());
        return out;
    }

    @Transactional(readOnly = true)
    public ReportPayload buildReport(String rawType) {
        String type = rawType == null ? "COURSE_WISE" : rawType.trim().toUpperCase(Locale.ROOT);
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);

        if ("STUDENT_ADMISSIONS".equals(type)) {
            List<String> cols = List.of(
                "Application ID", "Candidate Name", "Email", "Category", "Primary Course",
                "Department", "XII %", "Entrance %ile", "Merit Rank", "Status"
            );
            List<Application> apps = new ArrayList<>(appRepo.findAll());
            apps.sort(Comparator.comparing(Application::getAppId));
            List<List<String>> rows = apps.stream().map(a -> {
                ApplicantProfile p = a.getApplicant();
                return List.of(
                    a.getApplicationNo(),
                    p.getFullName(),
                    p.getUser().getEmail(),
                    p.getCategory().name(),
                    a.getPref1Prog().getCode(),
                    a.getPref1Prog().getDepartment(),
                    String.valueOf(p.getBoardXiiPct()),
                    String.valueOf(p.getEntrancePct()),
                    a.getMeritRank() != null ? "#" + a.getMeritRank() : "-",
                    a.getStatus().name()
                );
            }).toList();
            return new ReportPayload("STUDENT_ADMISSIONS", "Student Admission Applications Report",
                cycle != null ? cycle.getYearLabel() : "AY 2027-28", cols, rows);
        }

        if ("MERIT_LIST".equals(type)) {
            List<String> cols = List.of(
                "Merit Rank", "Application ID", "Candidate Name", "Category", "Composite Score",
                "XII %", "Entrance %ile", "Allotted Program", "Allotted Quota", "Status"
            );
            List<Application> ranked = new ArrayList<>(appRepo.findByStatusNotOrderByAppIdAsc(Enums.AppStatusEnum.DRAFT));
            ranked.sort(Comparator.comparing((Application a) -> a.getMeritRank() == null ? 999999 : a.getMeritRank())
                .thenComparing((a, b) -> Double.compare(
                    b.getCompositeScore() != null ? b.getCompositeScore() : 0.0,
                    a.getCompositeScore() != null ? a.getCompositeScore() : 0.0
                )));
            List<List<String>> rows = ranked.stream().map(a -> {
                ApplicantProfile p = a.getApplicant();
                SeatAllocation alloc = allocRepo.findByApplication_AppIdOrderByAllocIdDesc(a.getAppId()).stream()
                    .findFirst().orElse(null);
                return List.of(
                    a.getMeritRank() != null ? "#" + a.getMeritRank() : "-",
                    a.getApplicationNo(),
                    p.getFullName(),
                    p.getCategory().name(),
                    a.getCompositeScore() != null ? String.valueOf(a.getCompositeScore()) : "-",
                    String.valueOf(p.getBoardXiiPct()),
                    String.valueOf(p.getEntrancePct()),
                    alloc != null ? alloc.getProgram().getCode() : a.getPref1Prog().getCode(),
                    alloc != null ? alloc.getQuota().getCategory().name() : "-",
                    alloc != null ? alloc.getStatus().name() : a.getStatus().name()
                );
            }).toList();
            return new ReportPayload("MERIT_LIST", "Official Merit List & Seat Allotment Report",
                cycle != null ? cycle.getYearLabel() : "AY 2027-28", cols, rows);
        }

        // Default: COURSE_WISE
        List<String> cols = List.of(
            "Course Code", "Course Title", "Department", "Level", "Sanctioned Intake",
            "Filled Seats", "Vacant Seats", "Total Applicants", "Enrolled", "Tuition Revenue (INR)"
        );
        List<Program> programs = programRepo.findAllByOrderByProgramIdAsc();
        List<Application> allApps = appRepo.findAll();
        List<FeePayment> verifiedPays = paymentRepo.findTop100ByOrderByPayIdDesc().stream()
            .filter(fp -> fp.getStatus() == Enums.PayStatusEnum.VERIFIED)
            .toList();

        List<List<String>> rows = new ArrayList<>();
        for (Program prog : programs) {
            List<ProgramQuota> quotas = cycle != null
                ? quotaRepo.findByProgram_ProgramIdAndCycle_CycleId(prog.getProgramId(), cycle.getCycleId())
                : List.of();
            int intake = quotas.isEmpty() ? prog.getTotalIntake() : quotas.stream().mapToInt(ProgramQuota::getAllocatedSeats).sum();
            int filled = quotas.stream().mapToInt(ProgramQuota::getFilledSeats).sum();
            int vacant = Math.max(0, intake - filled);
            long applicantCount = allApps.stream()
                .filter(a -> Objects.equals(a.getPref1Prog().getProgramId(), prog.getProgramId())
                    && a.getStatus() != Enums.AppStatusEnum.DRAFT)
                .count();
            long enrolledCount = allApps.stream()
                .filter(a -> a.getStatus() == Enums.AppStatusEnum.ENROLLED
                    && allocRepo.findByApplication_AppIdOrderByAllocIdDesc(a.getAppId()).stream()
                        .anyMatch(al -> al.getStatus() == Enums.AllocStatusEnum.CONFIRMED
                            && Objects.equals(al.getProgram().getProgramId(), prog.getProgramId())))
                .count();
            long revenue = verifiedPays.stream()
                .filter(fp -> fp.getAllocation() != null
                    && Objects.equals(fp.getAllocation().getProgram().getProgramId(), prog.getProgramId()))
                .mapToLong(FeePayment::getAmount)
                .sum();

            rows.add(List.of(
                prog.getCode(),
                prog.getTitle(),
                prog.getDepartment(),
                prog.getDegreeLevel(),
                String.valueOf(intake),
                String.valueOf(filled),
                String.valueOf(vacant),
                String.valueOf(applicantCount),
                String.valueOf(enrolledCount),
                String.valueOf(revenue)
            ));
        }

        return new ReportPayload("COURSE_WISE", "Course-Wise Admission & Seat Utilization Report",
            cycle != null ? cycle.getYearLabel() : "AY 2027-28", cols, rows);
    }

    @Transactional(readOnly = true)
    public byte[] exportReportPdf(String rawType) {
        ReportPayload payload = buildReport(rawType);
        return offerPdfService.generateTableReportPdf(
            payload.title(),
            payload.cycleLabel() + "  |  Report Type: " + payload.reportType(),
            payload.columns(),
            payload.rows()
        );
    }

    @Transactional(readOnly = true)
    public byte[] exportReportExcel(String rawType) {
        ReportPayload payload = buildReport(rawType);
        return buildXlsxWorkbook(payload.reportType(), payload.columns(), payload.rows());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> searchApplications(
        String q,
        String programCode,
        String department,
        String status,
        String sortBy,
        String sortDir
    ) {
        String search = q != null ? q.trim().toLowerCase(Locale.ROOT) : "";
        String progFilter = programCode != null ? programCode.trim().toUpperCase(Locale.ROOT) : "";
        String deptFilter = department != null ? department.trim().toLowerCase(Locale.ROOT) : "";
        String statusFilter = status != null ? status.trim().toUpperCase(Locale.ROOT) : "";

        List<Program> allPrograms = programRepo.findAllByOrderByProgramIdAsc();
        List<String> courses = allPrograms.stream().map(Program::getCode).toList();
        List<String> departments = allPrograms.stream().map(Program::getDepartment).distinct().sorted().toList();
        List<String> statuses = Arrays.stream(Enums.AppStatusEnum.values()).map(Enum::name).toList();

        List<Application> filtered = appRepo.findAll().stream()
            .filter(a -> {
                ApplicantProfile p = a.getApplicant();
                if (!search.isBlank()) {
                    boolean match = a.getApplicationNo().toLowerCase(Locale.ROOT).contains(search)
                        || p.getFullName().toLowerCase(Locale.ROOT).contains(search)
                        || p.getUser().getEmail().toLowerCase(Locale.ROOT).contains(search);
                    if (!match) return false;
                }
                if (!progFilter.isBlank() && !"ALL".equals(progFilter)) {
                    boolean matchCourse = a.getPref1Prog().getCode().equalsIgnoreCase(progFilter)
                        || (a.getPref2Prog() != null && a.getPref2Prog().getCode().equalsIgnoreCase(progFilter))
                        || (a.getPref3Prog() != null && a.getPref3Prog().getCode().equalsIgnoreCase(progFilter));
                    if (!matchCourse) return false;
                }
                if (!deptFilter.isBlank() && !"all".equals(deptFilter)) {
                    if (!a.getPref1Prog().getDepartment().toLowerCase(Locale.ROOT).equals(deptFilter)) {
                        return false;
                    }
                }
                if (!statusFilter.isBlank() && !"ALL".equals(statusFilter)) {
                    if (!a.getStatus().name().equalsIgnoreCase(statusFilter)) {
                        return false;
                    }
                }
                return true;
            })
            .toList();

        boolean asc = "asc".equalsIgnoreCase(sortDir);
        Comparator<Application> comparator;
        if ("merit_rank".equalsIgnoreCase(sortBy)) {
            comparator = Comparator
                .comparing((Application a) -> a.getMeritRank() != null ? a.getMeritRank() : Integer.MAX_VALUE)
                .thenComparing((a, b) -> Double.compare(
                    b.getCompositeScore() != null ? b.getCompositeScore() : 0.0,
                    a.getCompositeScore() != null ? a.getCompositeScore() : 0.0
                ));
            if (!asc) {
                comparator = Comparator
                    .comparing((Application a) -> a.getMeritRank() != null ? -a.getMeritRank() : Integer.MIN_VALUE)
                    .thenComparingLong(Application::getAppId);
            }
        } else {
            comparator = Comparator.comparing(a -> a.getSubmittedAt() != null ? a.getSubmittedAt() : a.getCreatedAt());
            if (!asc) comparator = comparator.reversed();
        }

        List<Map<String, Object>> results = filtered.stream()
            .sorted(comparator)
            .map(a -> {
                ApplicantProfile p = a.getApplicant();
                SeatAllocation alloc = allocRepo.findByApplication_AppIdOrderByAllocIdDesc(a.getAppId()).stream()
                    .findFirst().orElse(null);
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("app_id", a.getAppId());
                m.put("application_no", a.getApplicationNo());
                m.put("full_name", p.getFullName());
                m.put("email", p.getUser().getEmail());
                m.put("category", p.getCategory().name());
                m.put("course_code", a.getPref1Prog().getCode());
                m.put("course_title", a.getPref1Prog().getTitle());
                m.put("department", a.getPref1Prog().getDepartment());
                m.put("board_xii_pct", p.getBoardXiiPct());
                m.put("entrance_pct", p.getEntrancePct());
                m.put("composite_score", a.getCompositeScore());
                m.put("merit_rank", a.getMeritRank());
                m.put("status", a.getStatus().name());
                m.put("allotted_program_code", alloc != null ? alloc.getProgram().getCode() : null);
                m.put("application_date", (a.getSubmittedAt() != null ? a.getSubmittedAt() : a.getCreatedAt()).toString());
                return m;
            })
            .toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("results", results);
        out.put("total", results.size());
        out.put("filters", Map.of("courses", courses, "departments", departments, "statuses", statuses));
        return out;
    }

    private byte[] buildXlsxWorkbook(String sheetName, List<String> headers, List<List<String>> rows) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ZipOutputStream zos = new ZipOutputStream(baos)) {

            writeZipEntry(zos, "[Content_Types].xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                  <Default Extension="xml" ContentType="application/xml"/>
                  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
                </Types>
                """);

            writeZipEntry(zos, "_rels/.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
                </Relationships>
                """);

            String safeSheet = sheetName.length() > 28 ? sheetName.substring(0, 28) : sheetName;
            writeZipEntry(zos, "xl/workbook.xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
                  <sheets>
                    <sheet name="%s" sheetId="1" r:id="rId1"/>
                  </sheets>
                </workbook>
                """.formatted(xmlEscape(safeSheet)));

            writeZipEntry(zos, "xl/_rels/workbook.xml.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
                  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
                </Relationships>
                """);

            writeZipEntry(zos, "xl/styles.xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                  <fonts count="2">
                    <font><sz val="11"/><name val="Calibri"/></font>
                    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
                  </fonts>
                  <fills count="3">
                    <fill><patternFill patternType="none"/></fill>
                    <fill><patternFill patternType="gray125"/></fill>
                    <fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/></patternFill></fill>
                  </fills>
                  <borders count="1"><border/></borders>
                  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
                  <cellXfs count="2">
                    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
                    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
                  </cellXfs>
                </styleSheet>
                """);

            StringBuilder sheet = new StringBuilder();
            sheet.append("""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                  <sheetData>
                """);

            sheet.append("<row r=\"1\">");
            for (int c = 0; c < headers.size(); c++) {
                String ref = colLetter(c) + "1";
                sheet.append("<c r=\"").append(ref).append("\" t=\"inlineStr\" s=\"1\"><is><t>")
                    .append(xmlEscape(headers.get(c))).append("</t></is></c>");
            }
            sheet.append("</row>");

            for (int r = 0; r < rows.size(); r++) {
                int rowNum = r + 2;
                sheet.append("<row r=\"").append(rowNum).append("\">");
                List<String> row = rows.get(r);
                for (int c = 0; c < headers.size(); c++) {
                    String val = c < row.size() && row.get(c) != null ? row.get(c) : "";
                    String ref = colLetter(c) + rowNum;
                    sheet.append("<c r=\"").append(ref).append("\" t=\"inlineStr\" s=\"0\"><is><t>")
                        .append(xmlEscape(val)).append("</t></is></c>");
                }
                sheet.append("</row>");
            }

            sheet.append("</sheetData></worksheet>");
            writeZipEntry(zos, "xl/worksheets/sheet1.xml", sheet.toString());
            zos.finish();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to build Excel workbook.", ex);
        }
    }

    private void writeZipEntry(ZipOutputStream zos, String name, String content) throws Exception {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(content.getBytes(StandardCharsets.UTF_8));
        zos.closeEntry();
    }

    private String colLetter(int index) {
        StringBuilder sb = new StringBuilder();
        int idx = index;
        while (idx >= 0) {
            sb.insert(0, (char) ('A' + (idx % 26)));
            idx = (idx / 26) - 1;
        }
        return sb.toString();
    }

    private String xmlEscape(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&apos;");
    }

    public record ReportPayload(
        String reportType,
        String title,
        String cycleLabel,
        List<String> columns,
        List<List<String>> rows
    ) {}
}
