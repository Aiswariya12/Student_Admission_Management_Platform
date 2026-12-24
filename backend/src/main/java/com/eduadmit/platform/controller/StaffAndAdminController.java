package com.eduadmit.platform.controller;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.AuditService;
import com.eduadmit.platform.service.MeritEngineService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
public class StaffAndAdminController {
    private final ApplicationRepository appRepo;
    private final DocumentRecordRepository docRepo;
    private final UserRepository userRepo;
    private final AcademicCycleRepository cycleRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final SeatAllocationRepository allocRepo;
    private final FeePaymentRepository paymentRepo;
    private final NotificationRecordRepository notifRepo;
    private final AuditLogRepository auditLogRepo;
    private final MeritEngineService meritEngineService;
    private final AuditService auditService;

    public StaffAndAdminController(
        ApplicationRepository appRepo,
        DocumentRecordRepository docRepo,
        UserRepository userRepo,
        AcademicCycleRepository cycleRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        SeatAllocationRepository allocRepo,
        FeePaymentRepository paymentRepo,
        NotificationRecordRepository notifRepo,
        AuditLogRepository auditLogRepo,
        MeritEngineService meritEngineService,
        AuditService auditService
    ) {
        this.appRepo = appRepo;
        this.docRepo = docRepo;
        this.userRepo = userRepo;
        this.cycleRepo = cycleRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.allocRepo = allocRepo;
        this.paymentRepo = paymentRepo;
        this.notifRepo = notifRepo;
        this.auditLogRepo = auditLogRepo;
        this.meritEngineService = meritEngineService;
        this.auditService = auditService;
    }

    // ==================== VERIFIER WORKBENCH (FR-04) ====================
    @GetMapping("/api/v1/verifier/queue")
    @PreAuthorize("hasAnyRole('DOC_VERIFIER','ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> verifierQueue() {
        List<Application> apps = new ArrayList<>(appRepo.findByStatusNotOrderByAppIdAsc(Enums.AppStatusEnum.DRAFT));
        apps.sort(Comparator.comparingInt((Application a) -> switch (a.getStatus()) {
            case SUBMITTED -> 1;
            case DOC_PENDING -> 2;
            case QUERY_RAISED -> 3;
            default -> 4;
        }).thenComparingLong(Application::getAppId));

        List<Map<String, Object>> queue = apps.stream().map(a -> {
            ApplicantProfile p = a.getApplicant();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("app_id", a.getAppId());
            m.put("application_no", a.getApplicationNo());
            m.put("full_name", p.getFullName());
            m.put("email", p.getUser().getEmail());
            m.put("category", p.getCategory().name());
            m.put("board_x_pct", p.getBoardXPct());
            m.put("board_xii_pct", p.getBoardXiiPct());
            m.put("board_xii_core_pct", p.getBoardXiiCorePct());
            m.put("entrance_pct", p.getEntrancePct());
            m.put("pref1_code", a.getPref1Prog().getCode());
            m.put("status", a.getStatus().name());
            m.put("documents", docRepo.findByApplication_AppIdOrderByDocIdAsc(a.getAppId()).stream().map(d -> {
                Map<String, Object> dm = new LinkedHashMap<>();
                dm.put("doc_id", d.getDocId());
                dm.put("app_id", a.getAppId());
                dm.put("doc_type", d.getDocType().name());
                dm.put("file_name", d.getFileName());
                dm.put("mime_type", d.getMimeType());
                dm.put("file_url", d.getFileUrl());
                dm.put("sha256_hash", d.getSha256Hash());
                dm.put("verify_status", d.getVerifyStatus().name());
                dm.put("verifier_remarks", d.getVerifierRemarks());
                return dm;
            }).toList());
            return m;
        }).toList();

        return ResponseEntity.ok(Map.of("queue", queue));
    }

    @PatchMapping("/api/v1/verifier/documents/{docId}")
    @PreAuthorize("hasRole('DOC_VERIFIER')")
    @Transactional
    public ResponseEntity<?> verifyDocument(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long docId,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        String statusStr = body.get("status") != null ? String.valueOf(body.get("status")) : "";
        if (!"VERIFIED".equals(statusStr) && !"QUERY_RAISED".equals(statusStr)) {
            return ResponseEntity.badRequest().body(Map.of("error", "status must be VERIFIED or QUERY_RAISED."));
        }
        String rawRemarks = body.get("remarks") != null ? String.valueOf(body.get("remarks")).trim() : "";
        String safeRemarks = SecurityUtils.sanitizeHtml(rawRemarks);
        if ("QUERY_RAISED".equals(statusStr) && safeRemarks.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Mandatory remarks are required when raising a re-upload query."));
        }

        DocumentRecord doc = docRepo.findById(docId).orElse(null);
        if (doc == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Document not found."));

        User verifier = userRepo.findById(principal.userId()).orElse(null);
        Enums.VerifyStatusEnum newDocStatus = Enums.VerifyStatusEnum.valueOf(statusStr);
        doc.setVerifyStatus(newDocStatus);
        doc.setVerifierRemarks(safeRemarks.isBlank() ? "Verified against official board marks." : safeRemarks);
        doc.setVerifiedBy(verifier);
        doc.setVerifiedAt(Instant.now());
        doc = docRepo.save(doc);

        Application app = doc.getApplication();
        List<DocumentRecord> allDocs = docRepo.findByApplication_AppIdOrderByDocIdAsc(app.getAppId());

        Enums.AppStatusEnum nextAppStatus = Enums.AppStatusEnum.DOC_PENDING;
        if (newDocStatus == Enums.VerifyStatusEnum.QUERY_RAISED
            || allDocs.stream().anyMatch(d -> d.getVerifyStatus() == Enums.VerifyStatusEnum.QUERY_RAISED)) {
            nextAppStatus = Enums.AppStatusEnum.QUERY_RAISED;
        } else {
            List<Enums.DocTypeEnum> required = new ArrayList<>(List.of(
                Enums.DocTypeEnum.CLASS_X_MARKSHEET,
                Enums.DocTypeEnum.CLASS_XII_MARKSHEET,
                Enums.DocTypeEnum.ENTRANCE_SCORECARD,
                Enums.DocTypeEnum.PHOTO_SIGNATURE,
                Enums.DocTypeEnum.GOVT_PHOTO_ID
            ));
            if (app.getApplicant().getCategory() != Enums.CategoryEnum.UNRESERVED) {
                required.add(Enums.DocTypeEnum.CATEGORY_CERTIFICATE);
            }
            boolean allVerified = required.stream().allMatch(reqType ->
                allDocs.stream().anyMatch(d -> d.getDocType() == reqType && d.getVerifyStatus() == Enums.VerifyStatusEnum.VERIFIED)
            );
            if (allVerified) nextAppStatus = Enums.AppStatusEnum.VERIFIED;
        }

        app.setStatus(nextAppStatus);
        app.setUpdatedAt(Instant.now());
        appRepo.save(app);

        NotificationRecord n = new NotificationRecord();
        n.setUser(app.getApplicant().getUser());
        n.setChannel(Enums.NotificationChannel.EMAIL);
        n.setSubject(newDocStatus == Enums.VerifyStatusEnum.VERIFIED
            ? "Document Approved (" + doc.getDocType() + ")"
            : "Re-upload Required (" + doc.getDocType() + ")");
        n.setMessage(newDocStatus == Enums.VerifyStatusEnum.VERIFIED
            ? "Your " + doc.getDocType() + " for " + app.getApplicationNo() + " has been verified."
            : "Query raised on " + doc.getDocType() + ": " + doc.getVerifierRemarks());
        notifRepo.save(n);

        auditService.log(principal.userId(), principal.email(), principal.role().name(), "documents",
            "DOC-" + docId,
            newDocStatus == Enums.VerifyStatusEnum.VERIFIED ? "DOCUMENT_APPROVED" : "DOCUMENT_REJECTED_REUPLOAD",
            app.getApplicationNo() + " " + doc.getDocType() + " -> " + statusStr + ". App status: " + nextAppStatus,
            200, SecurityUtils.getClientIp(req));

        Map<String, Object> docMap = new LinkedHashMap<>();
        docMap.put("doc_id", doc.getDocId());
        docMap.put("verify_status", doc.getVerifyStatus().name());
        docMap.put("verifier_remarks", doc.getVerifierRemarks());

        return ResponseEntity.ok(Map.of("document", docMap, "application_status", nextAppStatus.name()));
    }

    // ==================== ADMISSION OFFICER MERIT & ANALYTICS ====================
    @GetMapping("/api/v1/officer/merit")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getMeritLedger() {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        if (cycle == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "No active cycle."));

        List<Application> apps = new ArrayList<>(appRepo.findByCycle_CycleIdAndStatusNot(cycle.getCycleId(), Enums.AppStatusEnum.DRAFT));
        apps.sort(Comparator.comparing((Application a) -> a.getMeritRank() == null ? Integer.MAX_VALUE : a.getMeritRank())
            .thenComparingLong(Application::getAppId));

        List<Map<String, Object>> ledger = apps.stream().map(a -> {
            List<SeatAllocation> allocs = allocRepo.findByApplication_AppIdOrderByAllocIdDesc(a.getAppId());
            SeatAllocation sa = allocs.isEmpty() ? null : allocs.get(0);
            ApplicantProfile p = a.getApplicant();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("app_id", a.getAppId());
            row.put("application_no", a.getApplicationNo());
            row.put("status", a.getStatus().name());
            row.put("composite_score", a.getCompositeScore());
            row.put("merit_rank", a.getMeritRank());
            row.put("full_name", p.getFullName());
            row.put("category", p.getCategory().name());
            row.put("board_xii_pct", p.getBoardXiiPct());
            row.put("entrance_pct", p.getEntrancePct());
            row.put("pref1_code", a.getPref1Prog().getCode());
            row.put("allotted_program_code", sa != null ? sa.getProgram().getCode() : null);
            row.put("allotted_quota_category", sa != null ? sa.getQuota().getCategory().name() : null);
            row.put("waitlist_no", sa != null ? sa.getWaitlistNo() : null);
            return row;
        }).toList();

        long verifiedPool = appRepo.countByCycle_CycleIdAndStatusIn(cycle.getCycleId(), List.of(
            Enums.AppStatusEnum.VERIFIED, Enums.AppStatusEnum.SEAT_ALLOTTED,
            Enums.AppStatusEnum.WAITLISTED, Enums.AppStatusEnum.ENROLLED
        ));
        int sanctionedSeats = quotaRepo.findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(cycle.getCycleId())
            .stream().mapToInt(ProgramQuota::getAllocatedSeats).sum();
        long seatsAllotted = allocRepo.countByApplication_Cycle_CycleIdAndStatusIn(
            cycle.getCycleId(), List.of(Enums.AllocStatusEnum.OFFERED, Enums.AllocStatusEnum.CONFIRMED)
        );
        long waitlistedPool = allocRepo.countByApplication_Cycle_CycleIdAndStatus(
            cycle.getCycleId(), Enums.AllocStatusEnum.WAITLISTED
        );

        return ResponseEntity.ok(Map.of(
            "cycle", Map.of("cycle_id", cycle.getCycleId(), "year_label", cycle.getYearLabel()),
            "summary", Map.of(
                "verified_pool", verifiedPool,
                "sanctioned_seats", sanctionedSeats,
                "seats_allotted", seatsAllotted,
                "waitlisted_pool", waitlistedPool
            ),
            "ledger", ledger
        ));
    }

    @PostMapping("/api/v1/officer/merit/run")
    @PreAuthorize("hasRole('ADMISSION_OFFICER')")
    public ResponseEntity<?> runMerit(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody(required = false) Map<String, Object> body,
        HttpServletRequest req
    ) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        if (cycle == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "No active cycle."));
        Long cycleId = body != null && body.get("cycleId") instanceof Number n ? n.longValue() : cycle.getCycleId();
        int roundNo = body != null && body.get("roundNo") instanceof Number n ? n.intValue() : 1;
        boolean convert = body != null && Boolean.TRUE.equals(body.get("convertUnfilledCategories"));

        return ResponseEntity.ok(meritEngineService.runMeritAndSeatAllocation(
            cycleId, roundNo, convert, principal, SecurityUtils.getClientIp(req)
        ));
    }

    @PostMapping("/api/v1/officer/waitlist/promote")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<?> promoteWaitlist(@AuthenticationPrincipal AuthPrincipal principal, HttpServletRequest req) {
        return ResponseEntity.ok(meritEngineService.expireOverdueAndPromoteWaitlist(principal, SecurityUtils.getClientIp(req)));
    }

    @GetMapping("/api/v1/applicants/search")
    @PreAuthorize("hasAnyRole('DOC_VERIFIER','ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> searchApplicants(@RequestParam(defaultValue = "") String q) {
        List<Map<String, Object>> results = appRepo.searchApplications(q.trim()).stream().limit(50).map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("app_id", a.getAppId());
            m.put("application_no", a.getApplicationNo());
            m.put("status", a.getStatus().name());
            m.put("composite_score", a.getCompositeScore());
            m.put("merit_rank", a.getMeritRank());
            m.put("full_name", a.getApplicant().getFullName());
            m.put("category", a.getApplicant().getCategory().name());
            m.put("email", a.getApplicant().getUser().getEmail());
            return m;
        }).toList();
        return ResponseEntity.ok(Map.of("results", results));
    }

    @GetMapping("/api/v1/officer/analytics")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> analytics() {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        if (cycle == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "No active cycle."));

        long registered = userRepo.countByRole(Enums.RoleEnum.APPLICANT);
        long submitted = appRepo.countByCycle_CycleIdAndStatusNot(cycle.getCycleId(), Enums.AppStatusEnum.DRAFT);
        long verified = appRepo.countByCycle_CycleIdAndStatusIn(cycle.getCycleId(), List.of(
            Enums.AppStatusEnum.VERIFIED, Enums.AppStatusEnum.SEAT_ALLOTTED,
            Enums.AppStatusEnum.WAITLISTED, Enums.AppStatusEnum.ENROLLED
        ));
        long allotted = appRepo.countByCycle_CycleIdAndStatusIn(cycle.getCycleId(), List.of(
            Enums.AppStatusEnum.SEAT_ALLOTTED, Enums.AppStatusEnum.ENROLLED
        ));
        long enrolled = appRepo.countByCycle_CycleIdAndStatus(cycle.getCycleId(), Enums.AppStatusEnum.ENROLLED);
        long revenue = paymentRepo.sumAmountByStatus(Enums.PayStatusEnum.VERIFIED);

        List<ProgramQuota> allQuotas = quotaRepo.findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(cycle.getCycleId());
        List<SeatAllocation> cycleAllocs = allocRepo.findByApplication_Cycle_CycleIdAndRoundNoAndStatusIn(
            cycle.getCycleId(), 1, List.of(Enums.AllocStatusEnum.OFFERED, Enums.AllocStatusEnum.CONFIRMED)
        );
        List<Map<String, Object>> progBreakdown = programRepo.findAllByOrderByProgramIdAsc().stream().map(pr -> {
            int filled = allQuotas.stream()
                .filter(q -> Objects.equals(q.getProgram().getProgramId(), pr.getProgramId()))
                .mapToInt(ProgramQuota::getFilledSeats).sum();
            OptionalDouble avgOpt = cycleAllocs.stream()
                .filter(sa -> Objects.equals(sa.getProgram().getProgramId(), pr.getProgramId())
                    && sa.getApplication().getCompositeScore() != null)
                .mapToDouble(sa -> sa.getApplication().getCompositeScore())
                .average();
            Double avgMerit = avgOpt.isPresent() ? Math.round(avgOpt.getAsDouble() * 100.0) / 100.0 : null;
            Map<String, Object> pm = new LinkedHashMap<>();
            pm.put("program_id", pr.getProgramId());
            pm.put("code", pr.getCode());
            pm.put("title", pr.getTitle());
            pm.put("total_intake", pr.getTotalIntake());
            pm.put("filled_seats", filled);
            pm.put("avg_merit", avgMerit);
            return pm;
        }).toList();

        List<Map<String, Object>> categoryDistribution = Arrays.stream(Enums.CategoryEnum.values()).map(cat -> {
            int allocSeats = allQuotas.stream().filter(q -> q.getCategory() == cat).mapToInt(ProgramQuota::getAllocatedSeats).sum();
            int fillSeats = allQuotas.stream().filter(q -> q.getCategory() == cat).mapToInt(ProgramQuota::getFilledSeats).sum();
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("category", cat.name());
            cm.put("allocated", allocSeats);
            cm.put("filled", fillSeats);
            return cm;
        }).toList();

        return ResponseEntity.ok(Map.of(
            "cycle", Map.of("cycle_id", cycle.getCycleId(), "year_label", cycle.getYearLabel()),
            "funnel", Map.of(
                "registered_accounts", registered,
                "submitted_applications", submitted,
                "docs_verified", verified,
                "seats_allotted", allotted,
                "fee_paid_enrolled", enrolled,
                "total_revenue", revenue
            ),
            "programBreakdown", progBreakdown,
            "categoryDistribution", categoryDistribution
        ));
    }

    @GetMapping("/api/v1/officer/export/csv")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> exportCsv() {
        List<Application> apps = new ArrayList<>(appRepo.findAll());
        apps.sort(Comparator.comparing((Application a) -> a.getMeritRank() == null ? 999999 : a.getMeritRank())
            .thenComparingLong(Application::getAppId));

        StringBuilder sb = new StringBuilder();
        sb.append("Application No,Candidate Name,Email,Category,Class XII %,Entrance %ile,Composite Score,Merit Rank,Status,Primary Program\r\n");
        for (Application a : apps) {
            ApplicantProfile p = a.getApplicant();
            sb.append(a.getApplicationNo()).append(',')
              .append('"').append(p.getFullName().replace("\"", "\"\"")).append("\",")
              .append(p.getUser().getEmail()).append(',')
              .append(p.getCategory().name()).append(',')
              .append(p.getBoardXiiPct()).append(',')
              .append(p.getEntrancePct()).append(',')
              .append(a.getCompositeScore() != null ? a.getCompositeScore() : "").append(',')
              .append(a.getMeritRank() != null ? a.getMeritRank() : "").append(',')
              .append(a.getStatus().name()).append(',')
              .append(a.getPref1Prog().getCode()).append("\r\n");
        }

        byte[] bom = new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
        byte[] content = sb.toString().getBytes(StandardCharsets.UTF_8);
        byte[] out = new byte[bom.length + content.length];
        System.arraycopy(bom, 0, out, 0, bom.length);
        System.arraycopy(content, 0, out, bom.length, content.length);

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_TYPE, "text/csv; charset=utf-8")
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"eduadmit_roster_2027.csv\"")
            .body(out);
    }

    // ==================== SUPER ADMIN & AUDIT LOGS ====================
    @GetMapping({"/api/v1/admin/cycles", "/api/admin/cycles"})
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getAdminCycles() {
        List<Map<String, Object>> cycles = cycleRepo.findAll().stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("cycle_id", c.getCycleId());
            m.put("year_label", c.getYearLabel());
            m.put("open_date", c.getOpenDate().toString());
            m.put("close_date", c.getCloseDate().toString());
            m.put("merit_publish_date", c.getMeritPublishDate().toString());
            m.put("fee_cutoff_date", c.getFeeCutoffDate().toString());
            m.put("weight_xii", c.getWeightXii());
            m.put("weight_entrance", c.getWeightEntrance());
            return m;
        }).toList();

        List<ProgramQuota> quotaRows = cycles.isEmpty()
            ? quotaRepo.findAll()
            : quotaRepo.findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(((Number) cycles.get(0).get("cycle_id")).longValue());
        List<Map<String, Object>> quotas = quotaRows.stream().map(q -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("quota_id", q.getQuotaId());
            m.put("program_code", q.getProgram().getCode());
            m.put("program_title", q.getProgram().getTitle());
            m.put("category", q.getCategory().name());
            m.put("allocated_seats", q.getAllocatedSeats());
            m.put("filled_seats", q.getFilledSeats());
            m.put("cutoff_score", q.getCutoffScore());
            m.put("version", q.getVersion());
            return m;
        }).toList();

        return ResponseEntity.ok(Map.of("cycles", cycles, "programs", programRepo.findAllByOrderByProgramIdAsc(), "quotas", quotas));
    }

    @PutMapping("/api/v1/admin/cycles/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> updateCycle(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        AcademicCycle c = cycleRepo.findById(id).orElse(null);
        if (c == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Academic cycle not found."));

        if (body.containsKey("year_label")) {
            String rawYear = body.get("year_label") != null ? String.valueOf(body.get("year_label")).trim() : "";
            if (rawYear.length() < 2 || rawYear.length() > 40) {
                return ResponseEntity.badRequest().body(Map.of("error", "Admission year label must be between 2 and 40 characters (e.g., AY 2027-28)."));
            }
            Long currentCycleId = c.getCycleId();
            boolean duplicate = cycleRepo.findAll().stream()
                .anyMatch(other -> !Objects.equals(other.getCycleId(), currentCycleId)
                    && other.getYearLabel().equalsIgnoreCase(rawYear));
            if (duplicate) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "An academic cycle with year label '" + rawYear + "' already exists."));
            }
            c.setYearLabel(rawYear);
        }
        if (body.get("weight_xii") instanceof Number w12 && body.get("weight_entrance") instanceof Number wEnt) {
            if (w12.doubleValue() < 0 || wEnt.doubleValue() < 0 || Math.abs(w12.doubleValue() + wEnt.doubleValue() - 1.0) > 0.001) {
                return ResponseEntity.badRequest().body(Map.of("error", "Merit weights (weight_xii + weight_entrance) must be non-negative and sum to 1.0."));
            }
            c.setWeightXii(w12.doubleValue());
            c.setWeightEntrance(wEnt.doubleValue());
        }
        try {
            if (body.get("open_date") != null) c.setOpenDate(LocalDate.parse(String.valueOf(body.get("open_date"))));
            if (body.get("close_date") != null) c.setCloseDate(LocalDate.parse(String.valueOf(body.get("close_date"))));
            if (body.get("merit_publish_date") != null) c.setMeritPublishDate(LocalDate.parse(String.valueOf(body.get("merit_publish_date"))));
            if (body.get("fee_cutoff_date") != null) c.setFeeCutoffDate(LocalDate.parse(String.valueOf(body.get("fee_cutoff_date"))));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid date format in cycle configuration."));
        }
        if (!c.getCloseDate().isAfter(c.getOpenDate())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Cycle close date must be after open date."));
        }
        if (c.getMeritPublishDate().isBefore(c.getOpenDate())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Merit publication date cannot be earlier than open date."));
        }
        if (c.getFeeCutoffDate().isBefore(c.getOpenDate())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Fee cutoff date cannot be earlier than open date."));
        }
        c = cycleRepo.save(c);

        if (body.get("quotas") instanceof List<?> qUpdates) {
            for (Object item : qUpdates) {
                if (item instanceof Map<?, ?> qm
                    && qm.get("quota_id") instanceof Number qid
                    && qm.get("allocated_seats") instanceof Number seats) {
                    ProgramQuota pq = quotaRepo.findById(qid.longValue()).orElse(null);
                    if (pq != null && seats.intValue() >= pq.getFilledSeats()) {
                        pq.setAllocatedSeats(seats.intValue());
                        if (qm.get("cutoff_score") instanceof Number cs) {
                            pq.setCutoffScore(cs.doubleValue());
                        }
                        quotaRepo.save(pq);
                    }
                }
            }
        }

        auditService.log(principal.userId(), principal.email(), principal.role().name(), "academic_cycles",
            String.valueOf(id), "CYCLE_CONFIG_UPDATED",
            "Updated cycle rules (weights: " + c.getWeightXii() + "/" + c.getWeightEntrance() + ").",
            200, SecurityUtils.getClientIp(req));

        Map<String, Object> cycleMap = new LinkedHashMap<>();
        cycleMap.put("cycle_id", c.getCycleId());
        cycleMap.put("year_label", c.getYearLabel());
        cycleMap.put("open_date", c.getOpenDate().toString());
        cycleMap.put("close_date", c.getCloseDate().toString());
        cycleMap.put("merit_publish_date", c.getMeritPublishDate().toString());
        cycleMap.put("fee_cutoff_date", c.getFeeCutoffDate().toString());
        cycleMap.put("weight_xii", c.getWeightXii());
        cycleMap.put("weight_entrance", c.getWeightEntrance());

        return ResponseEntity.ok(Map.of("cycle", cycleMap));
    }

    @GetMapping("/api/v1/admin/users")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> listUsers() {
        List<Map<String, Object>> users = userRepo.findAll().stream()
            .sorted(Comparator.comparingLong(User::getUserId))
            .map(u -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("user_id", u.getUserId());
                m.put("email", u.getEmail());
                m.put("full_name", u.getFullName());
                m.put("role", u.getRole().name());
                m.put("active", u.isActive());
                m.put("locked_until", u.getLockedUntil() != null ? u.getLockedUntil().toString() : null);
                m.put("created_at", u.getCreatedAt().toString());
                return m;
            }).toList();
        return ResponseEntity.ok(Map.of("users", users));
    }

    @PatchMapping("/api/v1/admin/users/{id}/role")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> updateUserRole(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        String roleStr = body.get("role") != null ? String.valueOf(body.get("role")) : "";
        Enums.RoleEnum newRole;
        try {
            newRole = Enums.RoleEnum.valueOf(roleStr);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid RBAC role."));
        }
        User u = userRepo.findById(id).orElse(null);
        if (u == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found."));
        u.setRole(newRole);
        userRepo.save(u);
        auditService.log(principal.userId(), principal.email(), principal.role().name(), "users",
            String.valueOf(id), "RBAC_ROLE_CHANGED", "Assigned role " + newRole + " to user #" + id, 200, SecurityUtils.getClientIp(req));
        return ResponseEntity.ok(Map.of("updated", true, "user_id", id, "role", newRole.name()));
    }

    @PatchMapping("/api/v1/admin/users/{id}/unlock")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> unlockUser(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long id,
        HttpServletRequest req
    ) {
        User u = userRepo.findById(id).orElse(null);
        if (u == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found."));
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        userRepo.save(u);
        auditService.log(principal.userId(), principal.email(), principal.role().name(), "users",
            String.valueOf(id), "ACCOUNT_UNLOCKED", "Cleared lockout for " + u.getEmail(), 200, SecurityUtils.getClientIp(req));
        return ResponseEntity.ok(Map.of("unlocked", true, "user_id", id));
    }

    @GetMapping("/api/v1/admin/audit-logs")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','ADMISSION_OFFICER')")
    public ResponseEntity<?> auditLogs(
        @RequestParam(required = false) String role,
        @RequestParam(defaultValue = "100") int limit
    ) {
        var page = PageRequest.of(0, Math.min(200, Math.max(1, limit)));
        List<AuditLog> rows = (role != null && !role.isBlank())
            ? auditLogRepo.findByActorRoleOrderByLogIdDesc(role, page)
            : auditLogRepo.findAllByOrderByLogIdDesc(page);

        List<Map<String, Object>> logs = rows.stream().map(l -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("log_id", l.getLogId());
            m.put("created_at", l.getCreatedAt().toString());
            m.put("actor_email", l.getActorEmail());
            m.put("actor_role", l.getActorRole());
            m.put("action", l.getAction());
            m.put("entity_name", l.getEntityName());
            m.put("entity_id", l.getEntityId());
            m.put("details", l.getDetails());
            m.put("http_status", l.getHttpStatus());
            return m;
        }).toList();

        return ResponseEntity.ok(Map.of("logs", logs));
    }

    @PostMapping("/api/v1/admin/programs")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> createProgram(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        String code = body.get("code") != null ? String.valueOf(body.get("code")).trim().toUpperCase(Locale.ROOT) : "";
        String title = body.get("title") != null ? SecurityUtils.sanitizeHtml(String.valueOf(body.get("title")).trim()) : "";
        String degreeLevel = body.get("degree_level") != null ? String.valueOf(body.get("degree_level")).trim() : "UG - 4 Years";
        String department = body.get("department") != null ? SecurityUtils.sanitizeHtml(String.valueOf(body.get("department")).trim()) : "Engineering & Technology";
        int durationYears = body.get("duration_years") instanceof Number n ? Math.max(1, n.intValue()) : 4;
        int totalIntake = body.get("total_intake") instanceof Number n ? Math.max(5, n.intValue()) : 60;
        double minCutoff = body.get("min_cutoff_pct") instanceof Number n ? Math.max(35.0, Math.min(99.0, n.doubleValue())) : 55.0;
        int annualFee = body.get("annual_fee") instanceof Number n ? Math.max(1000, n.intValue()) : 65000;
        double prevCutoff = body.get("prev_year_cutoff") instanceof Number n ? Math.max(35.0, Math.min(99.0, n.doubleValue())) : minCutoff + 10.0;

        if (code.length() < 2 || title.length() < 3) {
            return ResponseEntity.badRequest().body(Map.of("error", "Program code and title are required."));
        }
        boolean duplicateCode = programRepo.findAll().stream().anyMatch(p -> p.getCode().equalsIgnoreCase(code));
        if (duplicateCode) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "A program with code " + code + " already exists."));
        }

        Program p = new Program();
        p.setCode(code);
        p.setTitle(title);
        p.setDegreeLevel(degreeLevel);
        p.setDepartment(department);
        p.setDurationYears(durationYears);
        p.setTotalIntake(totalIntake);
        p.setMinCutoffPct(minCutoff);
        p.setAnnualFee(annualFee);
        p.setPrevYearCutoff(prevCutoff);
        p = programRepo.save(p);

        AcademicCycle activeCycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        if (activeCycle != null) {
            Enums.CategoryEnum[] cats = {
                Enums.CategoryEnum.UNRESERVED, Enums.CategoryEnum.OBC, Enums.CategoryEnum.SC, Enums.CategoryEnum.ST, Enums.CategoryEnum.EWS
            };
            double[] pcts = {0.40, 0.27, 0.15, 0.075, 0.105};
            double[] deltas = {0.0, -5.6, -12.8, -18.1, -3.4};
            int remaining = p.getTotalIntake();
            for (int i = 0; i < cats.length; i++) {
                int seats = (i == cats.length - 1) ? remaining : (int) Math.round(p.getTotalIntake() * pcts[i]);
                remaining -= seats;
                ProgramQuota q = new ProgramQuota();
                q.setProgram(p);
                q.setCycle(activeCycle);
                q.setCategory(cats[i]);
                q.setAllocatedSeats(seats);
                q.setFilledSeats(0);
                q.setCutoffScore(Math.round((p.getPrevYearCutoff() + deltas[i]) * 100.0) / 100.0);
                quotaRepo.save(q);
            }
        }

        auditService.log(principal.userId(), principal.email(), principal.role().name(), "programs",
            String.valueOf(p.getProgramId()), "COURSE_CREATED",
            "Added program " + p.getCode() + " (" + p.getTitle() + ") with intake " + p.getTotalIntake(),
            201, SecurityUtils.getClientIp(req));

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("program", p));
    }

    @PutMapping("/api/v1/admin/quotas/{quotaId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> updateQuota(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long quotaId,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        ProgramQuota pq = quotaRepo.findById(quotaId).orElse(null);
        if (pq == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Quota entry not found."));
        }
        int newSeats = body.get("allocated_seats") instanceof Number n ? n.intValue() : pq.getAllocatedSeats();
        if (newSeats < pq.getFilledSeats()) {
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Allocated seats (" + newSeats + ") cannot be less than already filled seats (" + pq.getFilledSeats() + ")."
            ));
        }
        double newCutoff = body.get("cutoff_score") instanceof Number n ? n.doubleValue() : pq.getCutoffScore();
        pq.setAllocatedSeats(newSeats);
        pq.setCutoffScore(newCutoff);
        pq = quotaRepo.save(pq);

        Program prog = pq.getProgram();
        int updatedTotalIntake = quotaRepo.findByProgram_ProgramIdAndCycle_CycleId(prog.getProgramId(), pq.getCycle().getCycleId())
            .stream().mapToInt(ProgramQuota::getAllocatedSeats).sum();
        if (updatedTotalIntake > 0) {
            prog.setTotalIntake(updatedTotalIntake);
            programRepo.save(prog);
        }

        auditService.log(principal.userId(), principal.email(), principal.role().name(), "program_quotas",
            String.valueOf(quotaId), "QUOTA_UPDATED",
            "Updated " + prog.getCode() + " (" + pq.getCategory().name() + ") seats=" + newSeats + ", cutoff=" + newCutoff,
            200, SecurityUtils.getClientIp(req));

        return ResponseEntity.ok(Map.of("quota_id", pq.getQuotaId(), "allocated_seats", pq.getAllocatedSeats(), "cutoff_score", pq.getCutoffScore()));
    }

    @GetMapping("/api/v1/officer/payments")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> listAllTransactions() {
        List<Map<String, Object>> transactions = paymentRepo.findTop100ByOrderByPayIdDesc().stream().map(fp -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("pay_id", fp.getPayId());
            m.put("application_no", fp.getApplication().getApplicationNo());
            m.put("applicant_name", fp.getApplication().getApplicant().getFullName());
            m.put("fee_type", fp.getFeeType().name());
            m.put("payment_method", fp.getPaymentMethod());
            m.put("gateway_order_id", fp.getGatewayOrderId());
            m.put("gateway_payment_id", fp.getGatewayPaymentId());
            m.put("amount", fp.getAmount());
            m.put("status", fp.getStatus().name());
            m.put("receipt_no", fp.getReceiptNo());
            m.put("paid_at", fp.getPaidAt() != null ? fp.getPaidAt().toString() : null);
            m.put("created_at", fp.getCreatedAt().toString());
            return m;
        }).toList();
        return ResponseEntity.ok(Map.of("transactions", transactions));
    }
}
