package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class AssistantService {
    private static final Pattern PCT_PATTERN = Pattern.compile("\\b(100(?:\\.0+)?|\\d{1,2}(?:\\.\\d+)?)\\s*%?");

    private final AcademicCycleRepository cycleRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final ApplicantProfileRepository profileRepo;
    private final ApplicationRepository appRepo;
    private final CompletenessService completenessService;

    public AssistantService(
        AcademicCycleRepository cycleRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        ApplicantProfileRepository profileRepo,
        ApplicationRepository appRepo,
        CompletenessService completenessService
    ) {
        this.cycleRepo = cycleRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.profileRepo = profileRepo;
        this.appRepo = appRepo;
        this.completenessService = completenessService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> answer(String question, AuthPrincipal principal) {
        String q = question != null ? question.trim() : "";
        String lower = q.toLowerCase(Locale.ROOT);

        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue().orElse(null);
        List<Program> programs = programRepo.findAllByOrderByProgramIdAsc();
        List<ProgramQuota> allQuotas = cycle != null
            ? quotaRepo.findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(cycle.getCycleId())
            : List.of();

        ApplicantProfile profile = (principal != null && principal.role() == Enums.RoleEnum.APPLICANT)
            ? profileRepo.findByUser_UserId(principal.userId()).orElse(null)
            : null;
        Application app = (profile != null && cycle != null)
            ? appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId()).orElse(null)
            : null;

        List<Map<String, String>> links = new ArrayList<>();
        List<String> suggestions = new ArrayList<>();
        StringBuilder reply = new StringBuilder();

        // Check if query asks about personal status / completeness
        if (lower.contains("status") || lower.contains("complete") || lower.contains("missing")
            || lower.contains("my application") || lower.contains("progress") || lower.contains("checklist")) {
            if (principal != null && principal.role() == Enums.RoleEnum.APPLICANT) {
                Map<String, Object> comp = completenessService.evaluateForUser(principal.userId());
                reply.append("Your Application Completeness is ").append(comp.get("percentage"))
                    .append("% (").append(comp.get("completed_count")).append("/").append(comp.get("total_count"))
                    .append(" checks passed — ").append(comp.get("status_label")).append(").");
                if (app != null) {
                    reply.append("\n• Application No: ").append(app.getApplicationNo())
                        .append(" (Stage: ").append(app.getStatus().name()).append(")");
                }
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> items = (List<Map<String, Object>>) comp.get("items");
                List<String> pendingTitles = items.stream()
                    .filter(it -> !Boolean.TRUE.equals(it.get("completed")))
                    .map(it -> String.valueOf(it.get("title")))
                    .toList();
                if (!pendingTitles.isEmpty()) {
                    reply.append("\n• Remaining steps: ").append(String.join(", ", pendingTitles)).append(".");
                } else {
                    reply.append("\n• All required steps and documents are complete.");
                }
                links.add(link("Open Completeness Checker", "/applicant/completeness"));
                links.add(link("My Dashboard", "/applicant/dashboard"));
            } else {
                reply.append("Sign in with an Applicant account to inspect your live Application Completeness score, missing documents, and 7-stage progress.");
                links.add(link("Sign In / Register", "/login"));
            }
            suggestions.add("Which programs am I eligible for?");
            suggestions.add("What documents are mandatory?");
            return result(reply.toString(), suggestions, links);
        }

        // Check for eligibility / cutoff / scores
        if (lower.contains("eligib") || lower.contains("cutoff") || lower.contains("score")
            || lower.contains("merit") || lower.contains("chance") || extractNumbers(q).size() >= 1) {
            List<Double> nums = extractNumbers(q);
            Enums.CategoryEnum category = detectCategory(lower, profile != null ? profile.getCategory() : Enums.CategoryEnum.UNRESERVED);
            double xiiPct = !nums.isEmpty() ? nums.get(0) : (profile != null ? profile.getBoardXiiPct() : 0.0);
            double entPct = nums.size() >= 2 ? nums.get(1) : (profile != null ? profile.getEntrancePct() : 0.0);

            if (xiiPct <= 0 && entPct <= 0) {
                reply.append("Enter your Class XII % and Entrance percentile (e.g., \"Check eligibility with 86% and 91%\") or save your academic profile so I can evaluate live cutoffs across all ")
                    .append(programs.size()).append(" programs.");
                links.add(link("Open Eligibility Checker", "/eligibility"));
            } else {
                double w12 = cycle != null ? cycle.getWeightXii() : 0.40;
                double wEnt = cycle != null ? cycle.getWeightEntrance() : 0.60;
                double composite = Math.round((w12 * xiiPct + wEnt * entPct) * 100.0) / 100.0;
                reply.append("Live Eligibility Analysis (").append(category.name()).append(", Class XII: ")
                    .append(xiiPct).append("%");
                if (entPct > 0) reply.append(", Entrance: ").append(entPct).append("%ile, Composite Merit: ").append(composite);
                reply.append("):\n");

                int matchCount = 0;
                for (Program p : programs) {
                    double reqCutoff = Math.max(40.0, p.getMinCutoffPct() - category.getRelaxation());
                    int vacant = allQuotas.stream()
                        .filter(pq -> pq.getProgram().getProgramId().equals(p.getProgramId()) && pq.getCategory() == category)
                        .mapToInt(ProgramQuota::getVacantSeats)
                        .findFirst().orElse(0);
                    boolean ok = xiiPct >= reqCutoff;
                    if (ok) matchCount++;
                    reply.append("• ").append(p.getCode()).append(" (").append(p.getTitle()).append("): ")
                        .append(ok ? "ELIGIBLE" : "Below " + reqCutoff + "% cutoff")
                        .append(" • ").append(vacant).append(" vacant ").append(category.name()).append(" seats\n");
                }
                reply.append("Total Eligible Programs: ").append(matchCount).append(" of ").append(programs.size()).append(".");
                links.add(link("Eligibility & Seat Matrix", "/eligibility"));
                if (principal != null && principal.role() == Enums.RoleEnum.APPLICANT) {
                    links.add(link("Start / Edit Application", "/applicant/apply"));
                }
            }
            suggestions.add("What documents are required to apply?");
            suggestions.add("Show cycle deadlines and fee details");
            return result(reply.toString().trim(), suggestions, links);
        }

        // Specific program, seat matrix, fees
        if (lower.contains("course") || lower.contains("program") || lower.contains("branch")
            || lower.contains("seat") || lower.contains("fee") || lower.contains("intake")
            || lower.contains("cse") || lower.contains("mca") || lower.contains("mba")) {
            int totalIntake = programs.stream().mapToInt(Program::getTotalIntake).sum();
            int totalVacant = allQuotas.stream().mapToInt(ProgramQuota::getVacantSeats).sum();
            reply.append("EduAdmit ").append(cycle != null ? cycle.getYearLabel() : "AY 2027-28")
                .append(" offers ").append(programs.size()).append(" degree programs totaling ")
                .append(totalIntake).append(" sanctioned seats (").append(totalVacant).append(" currently vacant):\n");
            for (Program p : programs) {
                reply.append("• ").append(p.getCode()).append(" — ").append(p.getTitle())
                    .append(" (").append(p.getDegreeLevel()).append(", Intake ").append(p.getTotalIntake())
                    .append(", Min ").append(p.getMinCutoffPct()).append("%, INR ")
                    .append(String.format("%,d", p.getAnnualFee())).append("/yr)\n");
            }
            links.add(link("View Live Seat Matrix", "/eligibility"));
            suggestions.add("Check eligibility with 85% and 90%");
            suggestions.add("Explain merit formula & tie-breakers");
            return result(reply.toString().trim(), suggestions, links);
        }

        // Documents & upload validation
        if (lower.contains("doc") || lower.contains("upload") || lower.contains("certificate")
            || lower.contains("marksheet") || lower.contains("pdf")) {
            reply.append("Mandatory Document Checklist (Max 2 MB per file • PDF, JPEG, or PNG • SHA-256 Verified):\n")
                .append("1. Class X Marksheet & DOB Certificate (Mandatory)\n")
                .append("2. Class XII Board Marksheet (Mandatory)\n")
                .append("3. Entrance Exam Scorecard (Mandatory)\n")
                .append("4. Passport Photo & Signature (Mandatory)\n")
                .append("5. Government Photo ID (Mandatory)\n")
                .append("6. Category Reservation Certificate (Conditional for OBC/SC/ST/EWS)\n")
                .append("\nIf you already have an allotted seat, you can download your official PDF Admission Offer Letter from Fee & Offer Letter.");
            if (principal != null && principal.role() == Enums.RoleEnum.APPLICANT) {
                links.add(link("Completeness Check", "/applicant/completeness"));
                links.add(link("Fee & PDF Offer Letter", "/applicant/payments"));
            } else {
                links.add(link("Eligibility & Checklist", "/eligibility"));
            }
            suggestions.add("Check my application completeness");
            suggestions.add("Show cycle dates and merit rules");
            return result(reply.toString(), suggestions, links);
        }

        // Dates, deadlines, formula, or general overview
        if (cycle != null) {
            reply.append("EduAdmit Admission Guide (").append(cycle.getYearLabel()).append("):\n")
                .append("• Cycle Dates: Open ").append(cycle.getOpenDate())
                .append(" to ").append(cycle.getCloseDate())
                .append(" (Merit List: ").append(cycle.getMeritPublishDate())
                .append(", Fee Cutoff: ").append(cycle.getFeeCutoffDate()).append(")\n")
                .append("• Merit Formula: ").append(cycle.getWeightXii()).append(" x Class XII % + ")
                .append(cycle.getWeightEntrance()).append(" x Entrance %ile\n")
                .append("• Tie-Breaker: Composite -> Entrance % -> Core PCM/Stream % -> Class X % -> Earlier DOB\n")
                .append("• Seat Lock SLA: 72 hours after allotment with optimistic @Version lock & Razorpay receipt + downloadable PDF Admission Letter.");
        } else {
            reply.append("Welcome to the EduAdmit AI Admission Assistant. Ask me about program eligibility, cutoffs, category seat availability, mandatory documents, or your application completeness.");
        }

        links.add(link("Program Seat Matrix", "/eligibility"));
        if (principal != null && principal.role() == Enums.RoleEnum.APPLICANT) {
            links.add(link("Completeness Check", "/applicant/completeness"));
        } else if (principal == null) {
            links.add(link("Applicant Registration", "/register"));
        }
        suggestions.add("Check eligibility with 88% and 92%");
        suggestions.add("List all courses, intake & fees");
        suggestions.add("What documents are mandatory?");
        return result(reply.toString(), suggestions, links);
    }

    private List<Double> extractNumbers(String text) {
        List<Double> out = new ArrayList<>();
        Matcher m = PCT_PATTERN.matcher(text);
        while (m.find() && out.size() < 2) {
            try {
                double v = Double.parseDouble(m.group(1));
                if (v >= 0 && v <= 100) out.add(v);
            } catch (NumberFormatException ignored) {}
        }
        return out;
    }

    private Enums.CategoryEnum detectCategory(String lower, Enums.CategoryEnum fallback) {
        if (lower.contains("obc")) return Enums.CategoryEnum.OBC;
        if (lower.contains("ews")) return Enums.CategoryEnum.EWS;
        if (lower.contains(" sc ") || lower.endsWith(" sc")) return Enums.CategoryEnum.SC;
        if (lower.contains(" st ") || lower.endsWith(" st")) return Enums.CategoryEnum.ST;
        if (lower.contains("unreserved") || lower.contains("general") || lower.contains("gen")) return Enums.CategoryEnum.UNRESERVED;
        return fallback;
    }

    private Map<String, String> link(String label, String to) {
        return Map.of("label", label, "to", to);
    }

    private Map<String, Object> result(String reply, List<String> suggestions, List<Map<String, String>> links) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("reply", reply);
        m.put("suggestions", suggestions);
        m.put("quick_links", links);
        return m;
    }
}
