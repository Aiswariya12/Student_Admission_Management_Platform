package com.eduadmit.platform.controller;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.*;
import com.eduadmit.platform.service.AuditService;
import com.eduadmit.platform.service.MeritEngineService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class AuthAndPublicController {
    private final UserRepository userRepo;
    private final ApplicantProfileRepository profileRepo;
    private final AcademicCycleRepository cycleRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final ApplicationRepository appRepo;
    private final NotificationRecordRepository notifRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    public AuthAndPublicController(
        UserRepository userRepo,
        ApplicantProfileRepository profileRepo,
        AcademicCycleRepository cycleRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        ApplicationRepository appRepo,
        NotificationRecordRepository notifRepo,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        AuditService auditService
    ) {
        this.userRepo = userRepo;
        this.profileRepo = profileRepo;
        this.cycleRepo = cycleRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.appRepo = appRepo;
        this.notifRepo = notifRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
            "status", "UP",
            "service", "EduAdmit Platform API v2.4 (Java 17 + Spring Boot 3.3)",
            "database", "MySQL 8.0 InnoDB"
        );
    }

    @PostMapping("/auth/register")
    public ResponseEntity<?> register(@RequestBody Map<String, Object> body, HttpServletRequest req) {
        String email = str(body.get("email"));
        String password = str(body.get("password"));
        String fullName = str(body.get("full_name"));
        if (email == null || password == null || fullName == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "email, password, and full_name are required."));
        }
        String cleanEmail = email.trim().toLowerCase(Locale.ROOT);
        if (!cleanEmail.matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please enter a valid email address."));
        }
        String cleanName = SecurityUtils.sanitizeHtml(fullName.trim());
        if (cleanName.length() < 2) {
            return ResponseEntity.badRequest().body(Map.of("error", "Full name must be at least 2 characters."));
        }
        if (password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Password must be at least 6 characters."));
        }
        LocalDate parsedDob;
        try {
            String dobStr = str(body.get("dob"));
            parsedDob = (dobStr != null && !dobStr.isBlank()) ? LocalDate.parse(dobStr) : LocalDate.of(2008, 1, 1);
            if (parsedDob.isAfter(LocalDate.now().minusYears(14))) {
                return ResponseEntity.badRequest().body(Map.of("error", "Applicant must be at least 14 years old."));
            }
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid date of birth format (expected YYYY-MM-DD)."));
        }
        if (userRepo.findByEmailIgnoreCase(cleanEmail).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "An account with this email already exists."));
        }

        String otpCode = String.valueOf(100000 + new Random().nextInt(900000));
        User u = new User();
        u.setEmail(cleanEmail);
        u.setPasswordHash(passwordEncoder.encode(password));
        u.setFullName(cleanName);
        u.setRole(Enums.RoleEnum.APPLICANT);
        u.setActive(true);
        u.setOtpCode(otpCode);
        u.setOtpVerified(false);
        u = userRepo.save(u);

        Enums.CategoryEnum cat = parseCategory(str(body.get("category")));
        ApplicantProfile prof = new ApplicantProfile();
        prof.setUser(u);
        prof.setFullName(cleanName);
        prof.setDob(parsedDob);
        prof.setCategory(cat);
        profileRepo.save(prof);

        NotificationRecord n = new NotificationRecord();
        n.setUser(u);
        n.setChannel(Enums.NotificationChannel.EMAIL);
        n.setSubject("Verify your EduAdmit account");
        n.setMessage("Your EduAdmit registration OTP is " + otpCode + ".");
        notifRepo.save(n);

        auditService.log(u.getUserId(), cleanEmail, "APPLICANT", "users", String.valueOf(u.getUserId()),
            "APPLICANT_REGISTERED", "New applicant registered; OTP verification issued.", 201, SecurityUtils.getClientIp(req));

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("message", "Account created. Verification OTP dispatched to email.");
        resp.put("user_id", u.getUserId());
        resp.put("email", cleanEmail);
        resp.put("role", "APPLICANT");
        resp.put("otp_preview", otpCode);
        return ResponseEntity.status(HttpStatus.CREATED).body(resp);
    }

    @PostMapping("/auth/verify-otp")
    public ResponseEntity<?> verifyOtp(@RequestBody Map<String, Object> body) {
        String email = str(body.get("email"));
        String otp = str(body.get("otp"));
        if (email == null) return ResponseEntity.badRequest().body(Map.of("error", "Email is required."));
        User u = userRepo.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
        if (u == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Account not found."));
        if (otp == null || !otp.trim().equals(u.getOtpCode())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid OTP code."));
        }
        u.setOtpVerified(true);
        u.setOtpCode(null);
        userRepo.save(u);

        AuthPrincipal principal = new AuthPrincipal(u.getUserId(), u.getEmail(), u.getRole(), u.getFullName());
        String token = jwtService.generateToken(principal);
        return ResponseEntity.ok(Map.of(
            "verified", true,
            "token", token,
            "user", Map.of(
                "user_id", u.getUserId(),
                "email", u.getEmail(),
                "role", u.getRole().name(),
                "full_name", u.getFullName()
            )
        ));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@RequestBody Map<String, Object> body, HttpServletRequest req) {
        String email = str(body.get("email"));
        String password = str(body.get("password"));
        if (email == null || password == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email and password are required."));
        }
        User u = userRepo.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
        if (u == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid email or password."));
        }
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(Instant.now())) {
            auditService.log(u.getUserId(), u.getEmail(), u.getRole().name(), "auth_guard",
                String.valueOf(u.getUserId()), "LOCKED_LOGIN_BLOCKED",
                "Login attempt during 15-minute account lockout window.", 423, SecurityUtils.getClientIp(req));
            return ResponseEntity.status(423).body(Map.of(
                "error", "Account temporarily locked for 15 minutes due to 5 consecutive failed attempts.",
                "locked_until", u.getLockedUntil().toString()
            ));
        }

        if (!passwordEncoder.matches(password, u.getPasswordHash())) {
            int nextAttempts = u.getFailedAttempts() + 1;
            u.setFailedAttempts(nextAttempts);
            if (nextAttempts >= 5) {
                Instant lockedUntil = Instant.now().plus(15, ChronoUnit.MINUTES);
                u.setLockedUntil(lockedUntil);
                userRepo.save(u);
                auditService.log(u.getUserId(), u.getEmail(), u.getRole().name(), "auth_guard",
                    String.valueOf(u.getUserId()), "ACCOUNT_LOCKED_15M",
                    "Account locked for 15 minutes after " + nextAttempts + " consecutive failed attempts.",
                    423, SecurityUtils.getClientIp(req));
                return ResponseEntity.status(423).body(Map.of(
                    "error", "Account locked for 15 minutes after 5 failed attempts.",
                    "locked_until", lockedUntil.toString()
                ));
            }
            userRepo.save(u);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                "error", "Invalid email or password.",
                "remaining_attempts", 5 - nextAttempts
            ));
        }

        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        userRepo.save(u);

        AuthPrincipal principal = new AuthPrincipal(u.getUserId(), u.getEmail(), u.getRole(), u.getFullName());
        String token = jwtService.generateToken(principal);
        auditService.log(u.getUserId(), u.getEmail(), u.getRole().name(), "users",
            String.valueOf(u.getUserId()), "LOGIN_SUCCESS",
            "JWT issued for role " + u.getRole().name(), 200, SecurityUtils.getClientIp(req));

        return ResponseEntity.ok(Map.of(
            "token", token,
            "user", Map.of(
                "user_id", u.getUserId(),
                "email", u.getEmail(),
                "full_name", u.getFullName(),
                "role", u.getRole().name(),
                "otp_verified", u.isOtpVerified()
            )
        ));
    }

    @GetMapping("/auth/me")
    public ResponseEntity<?> me(@AuthenticationPrincipal AuthPrincipal principal) {
        ApplicantProfile prof = profileRepo.findByUser_UserId(principal.userId()).orElse(null);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("user", Map.of(
            "user_id", principal.userId(),
            "email", principal.email(),
            "role", principal.role().name(),
            "full_name", principal.fullName()
        ));
        if (prof != null) {
            Map<String, Object> pm = new LinkedHashMap<>();
            pm.put("profile_id", prof.getProfileId());
            pm.put("user_id", prof.getUser().getUserId());
            pm.put("full_name", prof.getFullName());
            pm.put("dob", prof.getDob().toString());
            pm.put("gender", prof.getGender());
            pm.put("phone", prof.getPhone());
            pm.put("address", prof.getAddress());
            pm.put("guardian_name", prof.getGuardianName());
            pm.put("category", prof.getCategory().name());
            pm.put("board_x_name", prof.getBoardXName());
            pm.put("board_x_pct", prof.getBoardXPct());
            pm.put("board_xii_name", prof.getBoardXiiName());
            pm.put("board_xii_pct", prof.getBoardXiiPct());
            pm.put("board_xii_core_pct", prof.getBoardXiiCorePct());
            pm.put("stream", prof.getStream());
            pm.put("entrance_exam", prof.getEntranceExam());
            pm.put("entrance_roll_no", prof.getEntranceRollNo());
            pm.put("entrance_pct", prof.getEntrancePct());
            pm.put("all_india_rank", prof.getAllIndiaRank());
            pm.put("dpdp_consent", prof.isDpdpConsent());
            resp.put("profile", pm);
        } else {
            resp.put("profile", null);
        }
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/programs/eligibility")
    public ResponseEntity<?> eligibility(
        @RequestParam(required = false) Double xiiPct,
        @RequestParam(required = false) Double entrancePct,
        @RequestParam(defaultValue = "UNRESERVED") String category,
        @RequestParam(required = false) String qualification,
        @RequestParam(required = false) String subjects
    ) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        if (cycle == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "No active academic cycle found."));
        }

        Enums.CategoryEnum catEnum = parseCategory(category);
        double relaxation = catEnum.getRelaxation();
        String normQual = qualification != null ? qualification.trim().toUpperCase(Locale.ROOT) : "";
        String normSubj = subjects != null ? subjects.trim().toUpperCase(Locale.ROOT) : "";

        List<Program> programs = programRepo.findAllByOrderByProgramIdAsc();
        List<Map<String, Object>> enriched = new ArrayList<>();
        int totalSeats = 0;

        for (Program prog : programs) {
            totalSeats += prog.getTotalIntake();
            List<ProgramQuota> quotas = quotaRepo.findByProgram_ProgramIdAndCycle_CycleId(
                prog.getProgramId(), cycle.getCycleId()
            );
            List<Map<String, Object>> qList = quotas.stream().map(q -> {
                Map<String, Object> qm = new LinkedHashMap<>();
                qm.put("quota_id", q.getQuotaId());
                qm.put("category", q.getCategory().name());
                qm.put("allocated_seats", q.getAllocatedSeats());
                qm.put("filled_seats", q.getFilledSeats());
                qm.put("vacant_seats", q.getVacantSeats());
                qm.put("cutoff_score", q.getCutoffScore());
                qm.put("version", q.getVersion());
                return qm;
            }).toList();

            boolean isPg = prog.getDegreeLevel().toUpperCase(Locale.ROOT).startsWith("PG");
            String minQual = isPg ? "Bachelor's Degree (Graduation)" : "10+2 (Class XII / HSC)";
            String subjReq = prog.getCode().startsWith("BT-")
                ? "Physics, Chemistry & Mathematics (PCM)"
                : ("PG-MCA".equalsIgnoreCase(prog.getCode())
                    ? "Mathematics / Computer Science"
                    : "Any Recognized Stream / Discipline");

            double effectiveCutoff = Math.max(40.0, prog.getMinCutoffPct() - relaxation);
            Map<String, Object> pm = new LinkedHashMap<>();
            pm.put("program_id", prog.getProgramId());
            pm.put("code", prog.getCode());
            pm.put("title", prog.getTitle());
            pm.put("degree_level", prog.getDegreeLevel());
            pm.put("department", prog.getDepartment());
            pm.put("duration_years", prog.getDurationYears());
            pm.put("total_intake", prog.getTotalIntake());
            pm.put("min_cutoff_pct", prog.getMinCutoffPct());
            pm.put("annual_fee", prog.getAnnualFee());
            pm.put("prev_year_cutoff", prog.getPrevYearCutoff());
            pm.put("effective_cutoff_pct", effectiveCutoff);
            pm.put("min_qualification", minQual);
            pm.put("subject_requirement", subjReq);
            pm.put("quotas", qList);

            boolean qualOk = true;
            boolean subjOk = true;
            boolean pctOk = true;
            List<String> reasons = new ArrayList<>();

            if (!normQual.isBlank()) {
                qualOk = !isPg || normQual.startsWith("BACHELOR") || normQual.contains("GRADUATE");
                reasons.add(qualOk
                    ? "Qualification met (" + minQual + ")."
                    : "Requires " + minQual + " for postgraduate admission.");
            }
            if (!normSubj.isBlank()) {
                if (prog.getCode().startsWith("BT-")) {
                    subjOk = "PCM".equals(normSubj);
                    reasons.add(subjOk
                        ? "Subject requirement met (PCM verified)."
                        : "Requires Physics, Chemistry & Mathematics (PCM).");
                } else if ("PG-MCA".equalsIgnoreCase(prog.getCode())) {
                    subjOk = "PCM".equals(normSubj) || "MATHS_CS".equals(normSubj) || "BACHELOR_CS_IT".equals(normSubj);
                    reasons.add(subjOk
                        ? "Subject requirement met (Mathematics / CS)."
                        : "Requires Mathematics or Computer Science background.");
                } else {
                    reasons.add("Subject requirement met (" + subjReq + ").");
                }
            }
            if (xiiPct != null) {
                pctOk = xiiPct >= effectiveCutoff;
                reasons.add(pctOk
                    ? (relaxation > 0
                        ? "Percentage met: " + xiiPct + "% >= " + effectiveCutoff + "% (" + catEnum.name() + " -" + relaxation + "% relaxation)."
                        : "Percentage met: " + xiiPct + "% >= " + effectiveCutoff + "% minimum cutoff.")
                    : "Percentage shortfall: " + xiiPct + "% is below " + effectiveCutoff + "% cutoff.");
                if (entrancePct != null) {
                    pm.put("predictedComposite", MeritEngineService.computeCompositeScore(
                        xiiPct, entrancePct, cycle.getWeightXii(), cycle.getWeightEntrance()
                    ));
                }
            }
            if (xiiPct != null || !normQual.isBlank() || !normSubj.isBlank()) {
                pm.put("eligible", qualOk && subjOk && pctOk);
                pm.put("eligibility_reasons", reasons);
                pm.put("eligibilityReason", String.join(" ", reasons));
            }
            enriched.add(pm);
        }

        Map<String, Object> cycleMap = new LinkedHashMap<>();
        cycleMap.put("cycle_id", cycle.getCycleId());
        cycleMap.put("year_label", cycle.getYearLabel());
        cycleMap.put("open_date", cycle.getOpenDate().toString());
        cycleMap.put("close_date", cycle.getCloseDate().toString());
        cycleMap.put("merit_publish_date", cycle.getMeritPublishDate().toString());
        cycleMap.put("fee_cutoff_date", cycle.getFeeCutoffDate().toString());
        cycleMap.put("weight_xii", cycle.getWeightXii());
        cycleMap.put("weight_entrance", cycle.getWeightEntrance());

        Map<String, Object> telemetry = Map.of(
            "total_programs", programs.size(),
            "total_seats", totalSeats,
            "total_applications", appRepo.countByCycle_CycleId(cycle.getCycleId())
        );
        return ResponseEntity.ok(Map.of("cycle", cycleMap, "programs", enriched, "telemetry", telemetry));
    }

    private static String str(Object v) {
        return v == null ? null : String.valueOf(v);
    }

    private static Enums.CategoryEnum parseCategory(String raw) {
        if (raw == null) return Enums.CategoryEnum.UNRESERVED;
        try {
            return Enums.CategoryEnum.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return Enums.CategoryEnum.UNRESERVED;
        }
    }
}
