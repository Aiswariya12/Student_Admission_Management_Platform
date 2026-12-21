package com.eduadmit.platform.controller;

import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.AuditService;
import com.eduadmit.platform.service.ReportAndVerificationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
public class ReportAndSearchController {
    private static final String XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private final ReportAndVerificationService service;
    private final AuditService auditService;

    public ReportAndSearchController(ReportAndVerificationService service, AuditService auditService) {
        this.service = service;
        this.auditService = auditService;
    }

    @GetMapping("/api/v1/officer/reports")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<Map<String, Object>> previewReport(
        @RequestParam(defaultValue = "COURSE_WISE") String type
    ) {
        var payload = service.buildReport(type);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("report_type", payload.reportType());
        out.put("title", payload.title());
        out.put("cycle_label", payload.cycleLabel());
        out.put("generated_at", Instant.now().toString());
        out.put("columns", payload.columns());
        out.put("rows", payload.rows());
        return ResponseEntity.ok(out);
    }

    @GetMapping("/api/v1/officer/reports/export/pdf")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<ByteArrayResource> exportPdf(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestParam(defaultValue = "COURSE_WISE") String type,
        HttpServletRequest req
    ) {
        String normType = type.trim().toLowerCase(Locale.ROOT);
        byte[] pdf = service.exportReportPdf(type);
        auditService.log(principal.userId(), principal.email(), principal.role().name(),
            "reports", normType, "REPORT_PDF_EXPORTED", "Exported " + normType + " report as PDF", 200, SecurityUtils.getClientIp(req));
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_PDF_VALUE)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"eduadmit_" + normType + "_report.pdf\"")
            .body(new ByteArrayResource(pdf));
    }

    @GetMapping("/api/v1/officer/reports/export/excel")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<ByteArrayResource> exportExcel(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestParam(defaultValue = "COURSE_WISE") String type,
        HttpServletRequest req
    ) {
        String normType = type.trim().toLowerCase(Locale.ROOT);
        byte[] xlsx = service.exportReportExcel(type);
        auditService.log(principal.userId(), principal.email(), principal.role().name(),
            "reports", normType, "REPORT_EXCEL_EXPORTED", "Exported " + normType + " report as Excel (.xlsx)", 200, SecurityUtils.getClientIp(req));
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_TYPE, XLSX_MIME)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"eduadmit_" + normType + "_report.xlsx\"")
            .body(new ByteArrayResource(xlsx));
    }

    @GetMapping("/api/v1/officer/applications/search")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN','DOC_VERIFIER')")
    public ResponseEntity<Map<String, Object>> searchApplications(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String program_code,
        @RequestParam(required = false) String department,
        @RequestParam(required = false) String status,
        @RequestParam(defaultValue = "application_date") String sort_by,
        @RequestParam(defaultValue = "desc") String sort_dir
    ) {
        return ResponseEntity.ok(service.searchApplications(
            q, program_code, department, status, sort_by, sort_dir
        ));
    }

    @GetMapping("/api/v1/verify-letter")
    public ResponseEntity<?> verifyLetter(
        @RequestParam String code
    ) {
        try {
            return ResponseEntity.ok(service.verifyAdmissionLetter(code));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("verified", false, "error", ex.getMessage()));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("verified", false, "error", ex.getMessage()));
        }
    }
}
