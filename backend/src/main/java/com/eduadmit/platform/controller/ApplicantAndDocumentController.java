package com.eduadmit.platform.controller;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.AuditService;
import com.eduadmit.platform.service.CompletenessService;
import com.eduadmit.platform.service.EmailNotificationService;
import com.eduadmit.platform.service.MeritEngineService;
import com.eduadmit.platform.service.OfferPdfService;
import com.eduadmit.platform.service.PaymentWebhookService;
import com.eduadmit.platform.service.ReportAndVerificationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class ApplicantAndDocumentController {
    private final AcademicCycleRepository cycleRepo;
    private final ApplicantProfileRepository profileRepo;
    private final ProgramRepository programRepo;
    private final ApplicationRepository appRepo;
    private final DocumentRecordRepository docRepo;
    private final SeatAllocationRepository allocRepo;
    private final FeePaymentRepository paymentRepo;
    private final NotificationRecordRepository notifRepo;
    private final MeritEngineService meritEngineService;
    private final PaymentWebhookService webhookService;
    private final AuditService auditService;
    private final CompletenessService completenessService;
    private final OfferPdfService offerPdfService;
    private final EmailNotificationService emailNotificationService;
    private final ReportAndVerificationService reportAndVerificationService;
    private final UserRepository userRepo;
    private final ObjectMapper objectMapper;
    private final Path uploadsDir;

    public ApplicantAndDocumentController(
        AcademicCycleRepository cycleRepo,
        ApplicantProfileRepository profileRepo,
        ProgramRepository programRepo,
        ApplicationRepository appRepo,
        DocumentRecordRepository docRepo,
        SeatAllocationRepository allocRepo,
        FeePaymentRepository paymentRepo,
        NotificationRecordRepository notifRepo,
        MeritEngineService meritEngineService,
        PaymentWebhookService webhookService,
        AuditService auditService,
        CompletenessService completenessService,
        OfferPdfService offerPdfService,
        EmailNotificationService emailNotificationService,
        ReportAndVerificationService reportAndVerificationService,
        UserRepository userRepo,
        ObjectMapper objectMapper,
        @Value("${eduadmit.uploads.dir:data/uploads}") String uploadsDirStr
    ) throws Exception {
        this.cycleRepo = cycleRepo;
        this.profileRepo = profileRepo;
        this.programRepo = programRepo;
        this.appRepo = appRepo;
        this.docRepo = docRepo;
        this.allocRepo = allocRepo;
        this.paymentRepo = paymentRepo;
        this.notifRepo = notifRepo;
        this.meritEngineService = meritEngineService;
        this.webhookService = webhookService;
        this.auditService = auditService;
        this.completenessService = completenessService;
        this.offerPdfService = offerPdfService;
        this.emailNotificationService = emailNotificationService;
        this.reportAndVerificationService = reportAndVerificationService;
        this.userRepo = userRepo;
        this.objectMapper = objectMapper;
        this.uploadsDir = Path.of(uploadsDirStr).toAbsolutePath().normalize();
        Files.createDirectories(this.uploadsDir);
    }

    @GetMapping("/applicant/dashboard")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> dashboard(@AuthenticationPrincipal AuthPrincipal principal) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        ApplicantProfile profile = profileRepo.findByUser_UserId(principal.userId()).orElse(null);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("cycle", cycle != null ? Map.of(
            "cycle_id", cycle.getCycleId(),
            "year_label", cycle.getYearLabel(),
            "open_date", cycle.getOpenDate().toString(),
            "close_date", cycle.getCloseDate().toString(),
            "merit_publish_date", cycle.getMeritPublishDate().toString(),
            "fee_cutoff_date", cycle.getFeeCutoffDate().toString(),
            "weight_xii", cycle.getWeightXii(),
            "weight_entrance", cycle.getWeightEntrance()
        ) : null);
        resp.put("profile", profile != null ? mapProfile(profile) : null);

        if (profile == null || cycle == null) {
            resp.put("application", null);
            resp.put("documents", List.of());
            resp.put("allocations", List.of());
            resp.put("payments", List.of());
            resp.put("notifications", List.of());
            return ResponseEntity.ok(resp);
        }

        Application app = appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null);
        resp.put("application", app != null ? mapApplication(app) : null);
        resp.put("documents", app != null ? docRepo.findByApplication_AppIdOrderByDocIdAsc(app.getAppId()).stream().map(this::mapDoc).toList() : List.of());
        resp.put("allocations", app != null ? allocRepo.findByApplication_AppIdOrderByAllocIdDesc(app.getAppId()).stream().map(this::mapAlloc).toList() : List.of());
        resp.put("payments", app != null ? paymentRepo.findByApplication_AppIdOrderByPayIdDesc(app.getAppId()).stream().map(this::mapPayment).toList() : List.of());
        resp.put("notifications", notifRepo.findTop15ByUser_UserIdOrderByNotifIdDesc(principal.userId()).stream().map(n -> Map.of(
            "notif_id", n.getNotifId(),
            "subject", n.getSubject(),
            "message", n.getMessage(),
            "sent_at", n.getSentAt().toString()
        )).toList());
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/applicant/completeness")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getCompleteness(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(completenessService.evaluateForUser(principal.userId()));
    }

    @GetMapping("/applicant/offer-pdf")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> downloadOfferPdf(@AuthenticationPrincipal AuthPrincipal principal) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        ApplicantProfile profile = profileRepo.findByUser_UserId(principal.userId()).orElse(null);
        if (cycle == null || profile == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Applicant profile or active cycle not found."));
        }
        Application app = appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null);
        if (app == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "No application found for active cycle."));
        }
        List<SeatAllocation> allocs = allocRepo.findByApplication_AppIdOrderByAllocIdDesc(app.getAppId());
        if (allocs.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "No seat allotment found to generate PDF offer letter."));
        }
        SeatAllocation activeAlloc = allocs.get(0);
        FeePayment paidPayment = paymentRepo.findByApplication_AppIdOrderByPayIdDesc(app.getAppId()).stream()
            .filter(p -> p.getFeeType() == Enums.FeeTypeEnum.ADMISSION_FEE && p.getStatus() == Enums.PayStatusEnum.VERIFIED)
            .findFirst().orElse(null);

        String vCode = reportAndVerificationService.computeVerificationCode(app.getApplicationNo());
        byte[] pdfBytes = offerPdfService.generateAdmissionLetterPdf(profile, app, activeAlloc, paidPayment, vCode);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_PDF_VALUE)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"EduAdmit_Admission_Letter_" + app.getApplicationNo() + ".pdf\"")
            .body(new ByteArrayResource(pdfBytes));
    }

    @PostMapping("/applicant/notifications/email-summary")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional
    public ResponseEntity<?> sendEmailSummary(
        @AuthenticationPrincipal AuthPrincipal principal,
        HttpServletRequest req
    ) {
        User user = userRepo.findById(principal.userId()).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User account not found."));
        }
        Map<String, Object> comp = completenessService.evaluateForUser(principal.userId());
        String subject = "EduAdmit Application Completeness Summary (" + comp.get("percentage") + "%)";
        String body = "Hello " + user.getFullName() + ", your application completeness is currently "
            + comp.get("percentage") + "% (" + comp.get("completed_count") + "/" + comp.get("total_count")
            + " checks complete, Status: " + comp.get("status_label") + ").";
        NotificationRecord saved = emailNotificationService.sendEmailNotification(user, subject, body);
        auditService.log(principal.userId(), principal.email(), "APPLICANT", "notifications",
            String.valueOf(saved.getNotifId()), "EMAIL_SUMMARY_SENT", "Dispatched application summary email to " + user.getEmail(),
            200, SecurityUtils.getClientIp(req));
        return ResponseEntity.ok(Map.of(
            "message", "Email notification dispatched to " + user.getEmail() + ".",
            "notif_id", saved.getNotifId(),
            "status", saved.getStatus()
        ));
    }

    @PostMapping("/applications")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional
    public ResponseEntity<?> saveOrSubmitApplication(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        String action = "SUBMIT".equalsIgnoreCase(str(body.get("action"))) ? "SUBMIT" : "DRAFT";
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        if (cycle == null) return ResponseEntity.badRequest().body(Map.of("error", "No active admission cycle."));

        ApplicantProfile profile = profileRepo.findByUser_UserId(principal.userId()).orElse(null);
        if (profile == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Applicant profile missing."));

        Application existing = appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null);
        if (existing != null && existing.getStatus() != Enums.AppStatusEnum.DRAFT && existing.getStatus() != Enums.AppStatusEnum.QUERY_RAISED) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                "error", "Duplicate submission blocked: application " + existing.getApplicationNo() + " is already " + existing.getStatus() + ".",
                "existingApplicationNo", existing.getApplicationNo(),
                "existingAppId", existing.getAppId()
            ));
        }

        Enums.CategoryEnum category = body.get("category") != null
            ? parseCategory(str(body.get("category")))
            : profile.getCategory();
        double xiiPct = dbl(body.get("board_xii_pct"), 0.0);
        double xPct = dbl(body.get("board_x_pct"), 0.0);
        double xiiCorePct = dbl(body.get("board_xii_core_pct"), xiiPct);
        double entrancePct = dbl(body.get("entrance_pct"), 0.0);
        Integer allIndiaRank = null;
        if (body.get("all_india_rank") != null && !String.valueOf(body.get("all_india_rank")).isBlank()) {
            try {
                int parsedRank = Integer.parseInt(String.valueOf(body.get("all_india_rank")).trim());
                if (parsedRank < 1) {
                    return ResponseEntity.badRequest().body(Map.of("error", "All India Rank must be a positive integer (>= 1)."));
                }
                allIndiaRank = parsedRank;
            } catch (NumberFormatException ex) {
                return ResponseEntity.badRequest().body(Map.of("error", "All India Rank must be a valid integer."));
            }
        }
        Long pref1Id = lng(body.get("pref1_prog_id"));
        Long pref2Id = lng(body.get("pref2_prog_id"));
        Long pref3Id = lng(body.get("pref3_prog_id"));

        if (xiiPct < 0 || xiiPct > 100 || xPct < 0 || xPct > 100 || xiiCorePct < 0 || xiiCorePct > 100 || entrancePct < 0 || entrancePct > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "All academic percentages and entrance percentiles must be between 0 and 100."));
        }
        if (pref1Id == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Primary program preference (pref1_prog_id) is required."));
        }
        if ((pref2Id != null && pref2Id.equals(pref1Id))
            || (pref3Id != null && (pref3Id.equals(pref1Id) || pref3Id.equals(pref2Id)))) {
            return ResponseEntity.badRequest().body(Map.of("error", "Program preferences #1, #2, and #3 must be distinct branches."));
        }
        Program prog1 = programRepo.findById(pref1Id).orElse(null);
        if (prog1 == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid primary program selected."));
        }

        double requiredCutoff = Math.max(40.0, prog1.getMinCutoffPct() - category.getRelaxation());
        if ("SUBMIT".equals(action) && xiiPct < requiredCutoff) {
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Eligibility check failed: Class XII aggregate " + xiiPct + "% is below required cutoff "
                    + requiredCutoff + "% for " + prog1.getCode() + " (" + category.name() + ").",
                "deficit", Math.round((requiredCutoff - xiiPct) * 100.0) / 100.0
            ));
        }

        boolean declared = Boolean.TRUE.equals(body.get("declaration_accepted")) || "true".equalsIgnoreCase(str(body.get("declaration_accepted")));
        if ("SUBMIT".equals(action) && !declared) {
            return ResponseEntity.badRequest().body(Map.of("error", "You must accept the declaration before final submission."));
        }

        if (str(body.get("full_name")) != null && !str(body.get("full_name")).isBlank()) {
            profile.setFullName(SecurityUtils.sanitizeHtml(str(body.get("full_name"))));
        }
        if (str(body.get("dob")) != null && !str(body.get("dob")).isBlank()) {
            try {
                profile.setDob(LocalDate.parse(str(body.get("dob"))));
            } catch (Exception ex) {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid Date of Birth format (expected YYYY-MM-DD)."));
            }
        }
        if (str(body.get("gender")) != null && !str(body.get("gender")).isBlank()) {
            profile.setGender(SecurityUtils.sanitizeHtml(str(body.get("gender")).trim()));
        }
        if (str(body.get("phone")) != null) profile.setPhone(SecurityUtils.sanitizeHtml(str(body.get("phone"))));
        if (str(body.get("address")) != null) profile.setAddress(SecurityUtils.sanitizeHtml(str(body.get("address"))));
        if (str(body.get("guardian_name")) != null) profile.setGuardianName(SecurityUtils.sanitizeHtml(str(body.get("guardian_name"))));
        profile.setCategory(category);
        if (str(body.get("board_x_name")) != null && !str(body.get("board_x_name")).isBlank()) {
            profile.setBoardXName(SecurityUtils.sanitizeHtml(str(body.get("board_x_name")).trim()));
        }
        profile.setBoardXPct(xPct);
        if (str(body.get("board_xii_name")) != null && !str(body.get("board_xii_name")).isBlank()) {
            profile.setBoardXiiName(SecurityUtils.sanitizeHtml(str(body.get("board_xii_name")).trim()));
        }
        profile.setBoardXiiPct(xiiPct);
        profile.setBoardXiiCorePct(xiiCorePct);
        if (str(body.get("stream")) != null && !str(body.get("stream")).isBlank()) {
            profile.setStream(SecurityUtils.sanitizeHtml(str(body.get("stream")).trim()));
        }
        if (str(body.get("entrance_exam")) != null && !str(body.get("entrance_exam")).isBlank()) {
            profile.setEntranceExam(SecurityUtils.sanitizeHtml(str(body.get("entrance_exam")).trim()));
        }
        profile.setEntrancePct(entrancePct);
        if (str(body.get("entrance_roll_no")) != null) {
            profile.setEntranceRollNo(SecurityUtils.sanitizeHtml(str(body.get("entrance_roll_no"))));
        }
        if (body.containsKey("all_india_rank")) {
            profile.setAllIndiaRank(allIndiaRank);
        }
        if (body.containsKey("dpdp_consent")) {
            boolean consent = Boolean.TRUE.equals(body.get("dpdp_consent")) || "true".equalsIgnoreCase(str(body.get("dpdp_consent")));
            profile.setDpdpConsent(consent);
        } else if ("SUBMIT".equals(action)) {
            profile.setDpdpConsent(declared);
        }
        profileRepo.save(profile);

        Enums.AppStatusEnum nextStatus = "SUBMIT".equals(action) ? Enums.AppStatusEnum.SUBMITTED : Enums.AppStatusEnum.DRAFT;
        Application app = existing != null ? existing : new Application();
        boolean isNew = (existing == null);
        if (isNew) {
            app.setApplicationNo("EDU-2027-" + (10000 + new Random().nextInt(89999)));
            app.setApplicant(profile);
            app.setCycle(cycle);
        }
        app.setPref1Prog(prog1);
        app.setPref2Prog(pref2Id != null ? programRepo.findById(pref2Id).orElse(null) : null);
        app.setPref3Prog(pref3Id != null ? programRepo.findById(pref3Id).orElse(null) : null);
        app.setStatus(nextStatus);
        app.setDeclarationAccepted(declared);
        if ("SUBMIT".equals(action)) {
            app.setSubmittedAt(Instant.now());
        }
        app.setUpdatedAt(Instant.now());
        app = appRepo.save(app);

        if ("SUBMIT".equals(action)) {
            NotificationRecord n = new NotificationRecord();
            n.setUser(profile.getUser());
            n.setChannel(Enums.NotificationChannel.EMAIL);
            n.setSubject("Application " + app.getApplicationNo() + " Submitted");
            n.setMessage("Your application " + app.getApplicationNo() + " has been locked and queued for faculty verification.");
            notifRepo.save(n);
        }

        int code = isNew ? 201 : 200;
        auditService.log(principal.userId(), principal.email(), principal.role().name(), "applications",
            app.getApplicationNo(), "SUBMIT".equals(action) ? "APPLICATION_SUBMITTED_LOCKED" : "APPLICATION_DRAFT_SAVED",
            "Application " + app.getApplicationNo() + " saved with status " + nextStatus, code, SecurityUtils.getClientIp(req));

        return ResponseEntity.status(code).body(Map.of("application", mapApplication(app)));
    }

    @PostMapping("/applications/{id}/documents")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional
    public ResponseEntity<?> uploadDocument(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long id,
        @RequestParam("doc_type") String docTypeRaw,
        @RequestParam("file") MultipartFile file,
        HttpServletRequest req
    ) throws Exception {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "No file attached."));
        }
        Enums.DocTypeEnum docType;
        try {
            docType = Enums.DocTypeEnum.valueOf(docTypeRaw.trim());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid document type."));
        }

        Application app = appRepo.findById(id).orElse(null);
        if (app == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Application not found."));
        if (!Objects.equals(app.getApplicant().getUser().getUserId(), principal.userId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Forbidden: application does not belong to current user."));
        }

        byte[] bytes = file.getBytes();
        SecurityUtils.ValidationResult check = SecurityUtils.validateUploadedBinary(bytes, file.getOriginalFilename(), file.getContentType());
        if (!check.valid()) {
            auditService.log(principal.userId(), principal.email(), principal.role().name(), "documents",
                String.valueOf(id), "INVALID_FILE_MIME_REJECT",
                "Rejected upload " + SecurityUtils.sanitizeHtml(file.getOriginalFilename()) + ": " + check.error(),
                400, SecurityUtils.getClientIp(req));
            return ResponseEntity.badRequest().body(Map.of("error", check.error()));
        }

        if (app.getStatus() == Enums.AppStatusEnum.VERIFIED
            || app.getStatus() == Enums.AppStatusEnum.SEAT_ALLOTTED
            || app.getStatus() == Enums.AppStatusEnum.ENROLLED) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Documents are locked after verification."));
        }

        String sha256 = SecurityUtils.computeSha256(bytes);
        String origName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.pdf";
        int dotIdx = origName.lastIndexOf('.');
        String ext = dotIdx >= 0 ? origName.substring(dotIdx).toLowerCase(Locale.ROOT) : ".pdf";
        String safeFileName = app.getApplicationNo() + "_" + docType.name() + "_" + UUID.randomUUID().toString().substring(0, 8) + ext;
        Files.write(uploadsDir.resolve(safeFileName), bytes);

        DocumentRecord doc = docRepo.findByApplication_AppIdAndDocType(id, docType).orElseGet(DocumentRecord::new);
        doc.setApplication(app);
        doc.setDocType(docType);
        doc.setFileName(SecurityUtils.sanitizeHtml(origName));
        doc.setMimeType(check.detectedMime());
        doc.setFileSize(bytes.length);
        doc.setFileUrl("/api/v1/documents/raw/" + safeFileName);
        doc.setSha256Hash(sha256);
        doc.setVerifyStatus(Enums.VerifyStatusEnum.PENDING);
        doc.setVerifierRemarks(null);
        doc.setUploadedAt(Instant.now());
        doc = docRepo.save(doc);

        if (app.getStatus() == Enums.AppStatusEnum.SUBMITTED || app.getStatus() == Enums.AppStatusEnum.QUERY_RAISED) {
            app.setStatus(Enums.AppStatusEnum.DOC_PENDING);
            app.setUpdatedAt(Instant.now());
            appRepo.save(app);
        }

        auditService.log(principal.userId(), principal.email(), principal.role().name(), "documents",
            app.getApplicationNo() + ":" + docType.name(), "DOCUMENT_UPLOADED",
            "Uploaded " + docType + " (" + bytes.length + " bytes, SHA-256: " + sha256.substring(0, 16) + "...).",
            201, SecurityUtils.getClientIp(req));

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("document", mapDoc(doc)));
    }

    @GetMapping("/documents/raw/{filename}")
    public ResponseEntity<?> serveRaw(@PathVariable String filename) throws Exception {
        Path safe = uploadsDir.resolve(Path.of(filename).getFileName().toString());
        if (!Files.exists(safe)) return ResponseEntity.notFound().build();
        byte[] bytes = Files.readAllBytes(safe);
        String mime = Files.probeContentType(safe);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(mime != null ? mime : "application/octet-stream"))
            .body(new ByteArrayResource(bytes));
    }

    @GetMapping(value = "/documents/preview-sample/{appId}/{docType}", produces = "image/svg+xml")
    @Transactional(readOnly = true)
    public ResponseEntity<String> previewSample(@PathVariable Long appId, @PathVariable String docType) {
        Application app = appRepo.findById(appId).orElse(null);
        if (app == null) return ResponseEntity.notFound().build();
        ApplicantProfile p = app.getApplicant();
        String svg = """
            <svg xmlns="http://www.w3.org/2000/svg" width="680" height="480" viewBox="0 0 680 480">
              <rect width="680" height="480" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" rx="8"/>
              <rect x="20" y="20" width="640" height="64" fill="#0f172a" rx="6"/>
              <text x="340" y="48" fill="#ffffff" font-family="sans-serif" font-size="16" font-weight="700" text-anchor="middle">OFFICIAL STATUTORY RECORD — %s</text>
              <text x="340" y="70" fill="#94a3b8" font-family="monospace" font-size="12" text-anchor="middle">APPLICATION: %s • DIGITALLY SEALED</text>
              <text x="40" y="125" fill="#334155" font-family="sans-serif" font-size="14" font-weight="700">Candidate: %s</text>
              <text x="420" y="125" fill="#475569" font-family="sans-serif" font-size="13">DOB: %s</text>
              <text x="40" y="152" fill="#475569" font-family="sans-serif" font-size="13">Category: %s</text>
              <text x="420" y="152" fill="#475569" font-family="sans-serif" font-size="13">Entrance Roll: %s</text>
              <line x1="40" y1="175" x2="640" y2="175" stroke="#e2e8f0" stroke-width="1.5"/>
              <rect x="40" y="210" width="600" height="42" fill="#f8fafc" stroke="#e2e8f0"/>
              <text x="55" y="235" fill="#334155" font-family="sans-serif" font-size="13">Class X (%s): %.2f%%</text>
              <rect x="40" y="252" width="600" height="42" fill="#ffffff" stroke="#e2e8f0"/>
              <text x="55" y="277" fill="#334155" font-family="sans-serif" font-size="13">Class XII (%s): %.2f%% (Core PCM: %.2f%%)</text>
              <rect x="40" y="294" width="600" height="42" fill="#f8fafc" stroke="#e2e8f0"/>
              <text x="55" y="319" fill="#2563eb" font-family="sans-serif" font-size="13" font-weight="700">%s Percentile: %.2f</text>
              <rect x="40" y="370" width="600" height="60" fill="#ecfdf5" stroke="#a7f3d0" rx="6"/>
              <text x="340" y="405" fill="#065f46" font-family="sans-serif" font-size="13" font-weight="700" text-anchor="middle">CRYPTOGRAPHICALLY VERIFIABLE ACADEMIC TRANSCRIPT</text>
            </svg>
            """.formatted(
                SecurityUtils.sanitizeHtml(docType.replace('_', ' ')),
                SecurityUtils.sanitizeHtml(app.getApplicationNo()),
                SecurityUtils.sanitizeHtml(p.getFullName()),
                p.getDob(),
                p.getCategory().name(),
                SecurityUtils.sanitizeHtml(p.getEntranceRollNo()),
                SecurityUtils.sanitizeHtml(p.getBoardXName()), p.getBoardXPct(),
                SecurityUtils.sanitizeHtml(p.getBoardXiiName()), p.getBoardXiiPct(), p.getBoardXiiCorePct(),
                SecurityUtils.sanitizeHtml(p.getEntranceExam()), p.getEntrancePct()
            );
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_TYPE, "image/svg+xml").body(svg);
    }

    @PostMapping("/payments/application-fee/order")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional
    public ResponseEntity<?> createApplicationFeeOrder(
        @AuthenticationPrincipal AuthPrincipal principal,
        HttpServletRequest req
    ) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        ApplicantProfile profile = profileRepo.findByUser_UserId(principal.userId()).orElse(null);
        if (cycle == null || profile == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Applicant profile or active cycle not found."));
        }
        Application app = appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null);
        if (app == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please save or submit Step 1 of your application before paying the application fee."));
        }

        List<FeePayment> existingAppPayments = paymentRepo.findByApplication_AppIdOrderByPayIdDesc(app.getAppId()).stream()
            .filter(fp -> fp.getFeeType() == Enums.FeeTypeEnum.APPLICATION_FEE)
            .toList();
        Optional<FeePayment> paidOpt = existingAppPayments.stream()
            .filter(fp -> fp.getStatus() == Enums.PayStatusEnum.VERIFIED)
            .findFirst();
        if (paidOpt.isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                "error", "Application fee already paid (Receipt " + paidOpt.get().getReceiptNo() + ")."
            ));
        }
        Optional<FeePayment> createdOpt = existingAppPayments.stream()
            .filter(fp -> fp.getStatus() == Enums.PayStatusEnum.CREATED)
            .findFirst();
        if (createdOpt.isPresent()) {
            FeePayment existingOrder = createdOpt.get();
            return ResponseEntity.ok(Map.of(
                "message", "Resuming pending Application Fee order.",
                "order", mapPayment(existingOrder)
            ));
        }

        int appFeeAmount = (profile.getCategory() == Enums.CategoryEnum.SC || profile.getCategory() == Enums.CategoryEnum.ST)
            ? 500
            : 1000;
        FeePayment fp = new FeePayment();
        fp.setApplication(app);
        fp.setAllocation(null);
        fp.setFeeType(Enums.FeeTypeEnum.APPLICATION_FEE);
        fp.setPaymentMethod("Razorpay UPI / Card");
        fp.setGatewayOrderId("order_app_" + UUID.randomUUID().toString().substring(0, 12));
        fp.setAmount(appFeeAmount);
        fp.setStatus(Enums.PayStatusEnum.CREATED);
        fp = paymentRepo.save(fp);

        auditService.log(principal.userId(), principal.email(), "APPLICANT", "fee_payments",
            fp.getGatewayOrderId(), "APPLICATION_FEE_ORDER_CREATED",
            "Created application fee order INR " + appFeeAmount + " for " + app.getApplicationNo(),
            201, SecurityUtils.getClientIp(req));

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
            "message", "Application fee payment order created. Complete Razorpay checkout.",
            "order", mapPayment(fp)
        ));
    }

    @GetMapping("/payments/history")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getApplicantPaymentHistory(@AuthenticationPrincipal AuthPrincipal principal) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        ApplicantProfile profile = profileRepo.findByUser_UserId(principal.userId()).orElse(null);
        int expectedAppFee = (profile != null && (profile.getCategory() == Enums.CategoryEnum.SC || profile.getCategory() == Enums.CategoryEnum.ST))
            ? 500
            : 1000;
        if (cycle == null || profile == null) {
            return ResponseEntity.ok(Map.of(
                "transactions", List.of(),
                "application_fee_amount", expectedAppFee,
                "application_fee_paid", false,
                "admission_fee_paid", false,
                "total_paid", 0
            ));
        }
        Application app = appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null);
        List<FeePayment> rows = app != null ? paymentRepo.findByApplication_AppIdOrderByPayIdDesc(app.getAppId()) : List.of();
        List<Map<String, Object>> transactions = rows.stream().map(this::mapPayment).toList();
        boolean appFeePaid = rows.stream().anyMatch(r -> r.getFeeType() == Enums.FeeTypeEnum.APPLICATION_FEE && r.getStatus() == Enums.PayStatusEnum.VERIFIED);
        boolean admissionFeePaid = rows.stream().anyMatch(r -> r.getFeeType() == Enums.FeeTypeEnum.ADMISSION_FEE && r.getStatus() == Enums.PayStatusEnum.VERIFIED);
        int totalPaid = rows.stream().filter(r -> r.getStatus() == Enums.PayStatusEnum.VERIFIED).mapToInt(FeePayment::getAmount).sum();

        return ResponseEntity.ok(Map.of(
            "transactions", transactions,
            "application_fee_amount", expectedAppFee,
            "application_fee_paid", appFeePaid,
            "admission_fee_paid", admissionFeePaid,
            "total_paid", totalPaid
        ));
    }

    @GetMapping("/payments/{payId}/receipt-pdf")
    @PreAuthorize("hasAnyRole('APPLICANT','ADMISSION_OFFICER','SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> downloadPaymentReceiptPdf(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long payId
    ) {
        FeePayment fp = paymentRepo.findById(payId).orElse(null);
        if (fp == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Payment record not found."));
        }
        if (principal.role() == Enums.RoleEnum.APPLICANT
            && !Objects.equals(fp.getApplication().getApplicant().getUser().getUserId(), principal.userId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Forbidden: payment receipt belongs to another applicant."));
        }
        if (fp.getStatus() != Enums.PayStatusEnum.VERIFIED) {
            return ResponseEntity.badRequest().body(Map.of("error", "Automatic receipt is available only after payment verification."));
        }
        byte[] pdfBytes = offerPdfService.generatePaymentReceiptPdf(fp);
        String fname = (fp.getReceiptNo() != null ? fp.getReceiptNo() : "Receipt_" + payId) + ".pdf";
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_PDF_VALUE)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fname + "\"")
            .body(new ByteArrayResource(pdfBytes));
    }

    @PostMapping("/allocations/{id}/confirm")
    @PreAuthorize("hasRole('APPLICANT')")
    public ResponseEntity<?> confirmSeat(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long id,
        @RequestBody(required = false) Map<String, Object> body,
        HttpServletRequest req
    ) {
        Long version = body != null ? lng(body.get("version")) : null;
        var outcome = meritEngineService.confirmSeatWithOptimisticLock(id, version, principal, SecurityUtils.getClientIp(req));
        if (!outcome.ok()) {
            return ResponseEntity.status(outcome.httpStatus()).body(Map.of("error", outcome.message()));
        }
        return ResponseEntity.ok(Map.of("message", outcome.message(), "order", outcome.order()));
    }

    @PostMapping("/payments/simulate-checkout")
    @PreAuthorize("hasRole('APPLICANT')")
    @Transactional
    public ResponseEntity<?> simulateCheckout(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) throws Exception {
        String orderId = str(body.get("gateway_order_id"));
        FeePayment fp = paymentRepo.findByGatewayOrderId(orderId).orElse(null);
        if (fp == null || !Objects.equals(fp.getApplication().getApplicant().getUser().getUserId(), principal.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Payment order not found."));
        }
        Map<String, Object> webhookPayload = Map.of(
            "event", "payment.captured",
            "payload", Map.of(
                "payment", Map.of(
                    "entity", Map.of(
                        "id", "pay_" + UUID.randomUUID().toString().substring(0, 8),
                        "order_id", fp.getGatewayOrderId(),
                        "amount", fp.getAmount() * 100
                    )
                )
            )
        );
        String rawJson = objectMapper.writeValueAsString(webhookPayload);
        String sig = SecurityUtils.signRazorpayPayload(rawJson, webhookService.getWebhookSecret());
        var res = webhookService.processRazorpayWebhook(rawJson, sig, SecurityUtils.getClientIp(req));
        return ResponseEntity.status(res.status()).body(res.body());
    }

    @PostMapping("/webhooks/razorpay")
    public ResponseEntity<?> razorpayWebhook(
        @RequestBody String rawBody,
        @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature,
        HttpServletRequest req
    ) {
        var outcome = webhookService.processRazorpayWebhook(rawBody, signature, SecurityUtils.getClientIp(req));
        return ResponseEntity.status(outcome.status()).body(outcome.body());
    }

    private Map<String, Object> mapProfile(ApplicantProfile p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("profile_id", p.getProfileId());
        m.put("user_id", p.getUser().getUserId());
        m.put("full_name", p.getFullName());
        m.put("dob", p.getDob().toString());
        m.put("gender", p.getGender());
        m.put("phone", p.getPhone());
        m.put("address", p.getAddress());
        m.put("guardian_name", p.getGuardianName());
        m.put("category", p.getCategory().name());
        m.put("board_x_name", p.getBoardXName());
        m.put("board_x_pct", p.getBoardXPct());
        m.put("board_xii_name", p.getBoardXiiName());
        m.put("board_xii_pct", p.getBoardXiiPct());
        m.put("board_xii_core_pct", p.getBoardXiiCorePct());
        m.put("stream", p.getStream());
        m.put("entrance_exam", p.getEntranceExam());
        m.put("entrance_roll_no", p.getEntranceRollNo());
        m.put("entrance_pct", p.getEntrancePct());
        m.put("all_india_rank", p.getAllIndiaRank());
        m.put("dpdp_consent", p.isDpdpConsent());
        return m;
    }

    private Map<String, Object> mapApplication(Application a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("app_id", a.getAppId());
        m.put("application_no", a.getApplicationNo());
        m.put("verification_code", reportAndVerificationService.computeVerificationCode(a.getApplicationNo()));
        m.put("status", a.getStatus().name());
        m.put("composite_score", a.getCompositeScore());
        m.put("merit_rank", a.getMeritRank());
        m.put("declaration_accepted", a.isDeclarationAccepted());
        m.put("submitted_at", a.getSubmittedAt() != null ? a.getSubmittedAt().toString() : null);
        m.put("created_at", a.getCreatedAt().toString());
        m.put("updated_at", a.getUpdatedAt().toString());
        m.put("pref1_prog_id", a.getPref1Prog().getProgramId());
        m.put("pref1_code", a.getPref1Prog().getCode());
        m.put("pref1_title", a.getPref1Prog().getTitle());
        m.put("pref2_prog_id", a.getPref2Prog() != null ? a.getPref2Prog().getProgramId() : null);
        m.put("pref2_code", a.getPref2Prog() != null ? a.getPref2Prog().getCode() : null);
        m.put("pref2_title", a.getPref2Prog() != null ? a.getPref2Prog().getTitle() : null);
        m.put("pref3_prog_id", a.getPref3Prog() != null ? a.getPref3Prog().getProgramId() : null);
        m.put("pref3_code", a.getPref3Prog() != null ? a.getPref3Prog().getCode() : null);
        m.put("pref3_title", a.getPref3Prog() != null ? a.getPref3Prog().getTitle() : null);
        return m;
    }

    private Map<String, Object> mapDoc(DocumentRecord d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("doc_id", d.getDocId());
        m.put("app_id", d.getApplication().getAppId());
        m.put("doc_type", d.getDocType().name());
        m.put("file_name", d.getFileName());
        m.put("mime_type", d.getMimeType());
        m.put("file_size", d.getFileSize());
        m.put("file_url", d.getFileUrl());
        m.put("sha256_hash", d.getSha256Hash());
        m.put("verify_status", d.getVerifyStatus().name());
        m.put("verifier_remarks", d.getVerifierRemarks());
        return m;
    }

    private Map<String, Object> mapAlloc(SeatAllocation sa) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("alloc_id", sa.getAllocId());
        m.put("program_code", sa.getProgram().getCode());
        m.put("program_title", sa.getProgram().getTitle());
        m.put("annual_fee", sa.getProgram().getAnnualFee());
        m.put("quota_category", sa.getQuota().getCategory().name());
        m.put("quota_version", sa.getQuota().getVersion());
        m.put("round_no", sa.getRoundNo());
        m.put("status", sa.getStatus().name());
        m.put("waitlist_no", sa.getWaitlistNo());
        m.put("expires_at", sa.getExpiresAt() != null ? sa.getExpiresAt().toString() : null);
        return m;
    }

    private Map<String, Object> mapPayment(FeePayment fp) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("pay_id", fp.getPayId());
        m.put("alloc_id", fp.getAllocation() != null ? fp.getAllocation().getAllocId() : null);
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
    }

    private static String str(Object v) { return v == null ? null : String.valueOf(v); }
    private static double dbl(Object v, double def) { return v instanceof Number n ? n.doubleValue() : def; }
    private static Long lng(Object v) { return v instanceof Number n ? n.longValue() : null; }
    private static Enums.CategoryEnum parseCategory(String s) {
        try { return Enums.CategoryEnum.valueOf(s.trim().toUpperCase(Locale.ROOT)); }
        catch (Exception e) { return Enums.CategoryEnum.UNRESERVED; }
    }
}
