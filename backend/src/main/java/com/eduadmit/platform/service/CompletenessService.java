package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class CompletenessService {
    private final UserRepository userRepo;
    private final AcademicCycleRepository cycleRepo;
    private final ApplicantProfileRepository profileRepo;
    private final ApplicationRepository appRepo;
    private final DocumentRecordRepository docRepo;

    public CompletenessService(
        UserRepository userRepo,
        AcademicCycleRepository cycleRepo,
        ApplicantProfileRepository profileRepo,
        ApplicationRepository appRepo,
        DocumentRecordRepository docRepo
    ) {
        this.userRepo = userRepo;
        this.cycleRepo = cycleRepo;
        this.profileRepo = profileRepo;
        this.appRepo = appRepo;
        this.docRepo = docRepo;
    }

    public Map<String, Object> evaluateForUser(Long userId) {
        User user = userRepo.findById(userId).orElse(null);
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        ApplicantProfile profile = profileRepo.findByUser_UserId(userId).orElse(null);
        Application app = (profile != null && cycle != null)
            ? appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null)
            : null;
        List<DocumentRecord> docs = app != null
            ? docRepo.findByApplication_AppIdOrderByDocIdAsc(app.getAppId())
            : List.of();

        List<Map<String, Object>> items = new ArrayList<>();

        // 1. OTP Verification
        boolean otpDone = user != null && user.isOtpVerified();
        items.add(checkItem(
            "email_verified",
            "Email & OTP Verification",
            "Verified primary email identity for application alerts & notifications.",
            otpDone,
            otpDone ? List.of() : List.of("Verify 6-digit OTP on sign-in"),
            "/login",
            "Verify Account"
        ));

        // 2. Personal & Contact Details
        List<String> personalMissing = new ArrayList<>();
        if (profile == null) {
            personalMissing.addAll(List.of("Full Name", "Date of Birth", "Phone", "Guardian Name", "Address"));
        } else {
            if (isBlank(profile.getFullName())) personalMissing.add("Full Name");
            if (profile.getDob() == null) personalMissing.add("Date of Birth");
            if (isBlank(profile.getPhone()) || profile.getPhone().replaceAll("\\D", "").length() < 10) personalMissing.add("10-Digit Phone");
            if (isBlank(profile.getGuardianName())) personalMissing.add("Guardian Name");
            if (isBlank(profile.getAddress())) personalMissing.add("Residential Address");
        }
        items.add(checkItem(
            "personal_details",
            "Personal & Contact Profile",
            "Applicant identity, guardian information, and verified mobile contact.",
            personalMissing.isEmpty(),
            personalMissing,
            "/applicant/apply",
            "Complete Step 1"
        ));

        // 3. Academic Marks (X & XII)
        List<String> academicMissing = new ArrayList<>();
        if (profile == null) {
            academicMissing.addAll(List.of("Class X %", "Class XII %", "Class XII Core %"));
        } else {
            if (profile.getBoardXPct() <= 0) academicMissing.add("Class X Percentage");
            if (profile.getBoardXiiPct() <= 0) academicMissing.add("Class XII Aggregate %");
            if (profile.getBoardXiiCorePct() <= 0) academicMissing.add("Class XII Core %");
        }
        items.add(checkItem(
            "academic_marks",
            "Class X & Class XII Academics",
            "Board examination percentages used for cutoff verification and merit scoring.",
            academicMissing.isEmpty(),
            academicMissing,
            "/applicant/apply",
            "Complete Step 2"
        ));

        // 4. Entrance Exam Credentials
        List<String> entranceMissing = new ArrayList<>();
        if (profile == null) {
            entranceMissing.addAll(List.of("Entrance Exam Name", "Entrance Percentile", "Entrance Roll No"));
        } else {
            if (isBlank(profile.getEntranceExam())) entranceMissing.add("Entrance Exam Name");
            if (profile.getEntrancePct() <= 0) entranceMissing.add("Entrance Percentile");
            if (isBlank(profile.getEntranceRollNo())) entranceMissing.add("Entrance Roll Number");
        }
        items.add(checkItem(
            "entrance_details",
            "Entrance Exam Credentials",
            "National/state test percentile (60% merit weight) and roll number.",
            entranceMissing.isEmpty(),
            entranceMissing,
            "/applicant/apply",
            "Update Step 2"
        ));

        // 5. Program Preferences & Cutoff Check
        List<String> prefMissing = new ArrayList<>();
        if (app == null || app.getPref1Prog() == null) {
            prefMissing.add("Primary Program Preference (#1)");
        } else if (profile != null) {
            double reqCutoff = Math.max(40.0, app.getPref1Prog().getMinCutoffPct() - profile.getCategory().getRelaxation());
            if (profile.getBoardXiiPct() < reqCutoff) {
                prefMissing.add("Class XII % (" + profile.getBoardXiiPct() + "%) below " + reqCutoff + "% cutoff for " + app.getPref1Prog().getCode());
            }
        }
        items.add(checkItem(
            "program_preferences",
            "Program Preferences & Eligibility",
            "Preference #1 branch selected and meets category minimum cutoff.",
            prefMissing.isEmpty(),
            prefMissing,
            "/eligibility",
            "Check Eligibility"
        ));

        // 6. Mandatory Document Vault
        Set<Enums.DocTypeEnum> requiredDocs = EnumSet.of(
            Enums.DocTypeEnum.CLASS_X_MARKSHEET,
            Enums.DocTypeEnum.CLASS_XII_MARKSHEET,
            Enums.DocTypeEnum.ENTRANCE_SCORECARD,
            Enums.DocTypeEnum.PHOTO_SIGNATURE,
            Enums.DocTypeEnum.GOVT_PHOTO_ID
        );
        if (profile != null && profile.getCategory() != Enums.CategoryEnum.UNRESERVED) {
            requiredDocs.add(Enums.DocTypeEnum.CATEGORY_CERTIFICATE);
        }
        Map<Enums.DocTypeEnum, DocumentRecord> docMap = docs.stream()
            .collect(Collectors.toMap(DocumentRecord::getDocType, d -> d, (a, b) -> b));
        List<String> docMissing = new ArrayList<>();
        for (Enums.DocTypeEnum reqType : requiredDocs) {
            DocumentRecord rec = docMap.get(reqType);
            if (rec == null) {
                docMissing.add(reqType.name().replace('_', ' '));
            } else if (rec.getVerifyStatus() == Enums.VerifyStatusEnum.QUERY_RAISED) {
                docMissing.add("Re-upload " + reqType.name().replace('_', ' '));
            }
        }
        items.add(checkItem(
            "document_vault",
            "Document Vault (" + (requiredDocs.size() - docMissing.size()) + "/" + requiredDocs.size() + ")",
            "SHA-256 verified PDF/JPEG/PNG certificates (conditional category certificate if reserved).",
            docMissing.isEmpty(),
            docMissing,
            "/applicant/apply",
            "Upload Documents"
        ));

        // 7. DPDP Consent & Final Submission
        List<String> submitMissing = new ArrayList<>();
        if (profile == null || !profile.isDpdpConsent()) submitMissing.add("DPDP Consent");
        if (app == null || !app.isDeclarationAccepted()) submitMissing.add("Applicant Declaration");
        if (app == null || app.getStatus() == Enums.AppStatusEnum.DRAFT) submitMissing.add("Final Submit");
        items.add(checkItem(
            "declaration_submitted",
            "Declaration & Final Submission",
            "DPDP Act consent accepted and dossier locked for faculty verification.",
            submitMissing.isEmpty(),
            submitMissing,
            "/applicant/apply",
            "Review & Submit"
        ));

        int completedCount = (int) items.stream().filter(m -> Boolean.TRUE.equals(m.get("completed"))).count();
        int totalCount = items.size();
        int percentage = (int) Math.round((completedCount * 100.0) / totalCount);

        boolean readyToSubmit = items.stream()
            .filter(m -> !"declaration_submitted".equals(m.get("id")))
            .allMatch(m -> Boolean.TRUE.equals(m.get("completed")));

        String statusLabel = completedCount == totalCount
            ? "Complete & Submitted"
            : readyToSubmit
            ? "Ready for Final Submission"
            : percentage >= 60
            ? "In Progress"
            : "Needs Attention";

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("percentage", percentage);
        out.put("completed_count", completedCount);
        out.put("total_count", totalCount);
        out.put("ready_to_submit", readyToSubmit);
        out.put("status_label", statusLabel);
        out.put("application_no", app != null ? app.getApplicationNo() : null);
        out.put("application_status", app != null ? app.getStatus().name() : null);
        out.put("items", items);
        return out;
    }

    private Map<String, Object> checkItem(
        String id,
        String title,
        String description,
        boolean completed,
        List<String> missingFields,
        String actionPath,
        String actionLabel
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("title", title);
        m.put("description", description);
        m.put("completed", completed);
        m.put("missing_fields", missingFields);
        m.put("action_path", actionPath);
        m.put("action_label", actionLabel);
        return m;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }
}
