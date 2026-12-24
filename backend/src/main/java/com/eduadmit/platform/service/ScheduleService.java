package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class ScheduleService {
    private final AcademicCycleRepository cycleRepo;
    private final AnnouncementRepository announcementRepo;
    private final ApplicantProfileRepository profileRepo;
    private final ApplicationRepository appRepo;
    private final SeatAllocationRepository allocRepo;
    private final UserRepository userRepo;
    private final EmailNotificationService emailNotificationService;
    private final AuditService auditService;

    public ScheduleService(
        AcademicCycleRepository cycleRepo,
        AnnouncementRepository announcementRepo,
        ApplicantProfileRepository profileRepo,
        ApplicationRepository appRepo,
        SeatAllocationRepository allocRepo,
        UserRepository userRepo,
        EmailNotificationService emailNotificationService,
        AuditService auditService
    ) {
        this.cycleRepo = cycleRepo;
        this.announcementRepo = announcementRepo;
        this.profileRepo = profileRepo;
        this.appRepo = appRepo;
        this.allocRepo = allocRepo;
        this.userRepo = userRepo;
        this.emailNotificationService = emailNotificationService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getScheduleOverview(AuthPrincipal principal) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        String windowStatus;
        if (today.isBefore(cycle.getOpenDate())) {
            windowStatus = "UPCOMING";
        } else if (today.isAfter(cycle.getCloseDate())) {
            windowStatus = "CLOSED";
        } else {
            windowStatus = "OPEN";
        }

        Map<String, Object> cycleMap = new LinkedHashMap<>();
        cycleMap.put("cycle_id", cycle.getCycleId());
        cycleMap.put("year_label", cycle.getYearLabel());
        cycleMap.put("open_date", cycle.getOpenDate().toString());
        cycleMap.put("close_date", cycle.getCloseDate().toString());
        cycleMap.put("merit_publish_date", cycle.getMeritPublishDate().toString());
        cycleMap.put("fee_cutoff_date", cycle.getFeeCutoffDate().toString());
        cycleMap.put("window_status", windowStatus);
        cycleMap.put("days_to_open", ChronoUnit.DAYS.between(today, cycle.getOpenDate()));
        cycleMap.put("days_to_close", ChronoUnit.DAYS.between(today, cycle.getCloseDate()));

        List<Map<String, Object>> milestones = List.of(
            buildMilestone(
                "APPLICATION_OPEN",
                "Application Portal Opens",
                cycle.getOpenDate(),
                today,
                "4-step online intake and ₹1,000 application fee portal opens for " + cycle.getYearLabel() + "."
            ),
            buildMilestone(
                "MERIT_LIST",
                "Provisional Merit List Publication",
                cycle.getMeritPublishDate(),
                today,
                "Weighted composite score (40% Class XII + 60% Entrance) & statutory category ranks released."
            ),
            buildMilestone(
                "FEE_CUTOFF",
                "Admission Fee Settlement Cutoff",
                cycle.getFeeCutoffDate(),
                today,
                "Final date to settle allotted tuition fees and download official enrollment offer letter."
            ),
            buildMilestone(
                "APPLICATION_CLOSE",
                "Application Intake Closes",
                cycle.getCloseDate(),
                today,
                "Last date for final profile submission and mandatory verification document uploads."
            )
        );

        List<Map<String, Object>> announcements = announcementRepo
            .findByActiveTrueOrderByPinnedDescAnnouncementIdDesc()
            .stream()
            .map(this::toAnnouncementMap)
            .toList();

        List<Map<String, Object>> reminders = buildReminders(cycle, today, principal);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("cycle", cycleMap);
        out.put("milestones", milestones);
        out.put("announcements", announcements);
        out.put("reminders", reminders);
        return out;
    }

    @Transactional
    public Map<String, Object> updateCycleDates(
        String yearLabel,
        LocalDate openDate,
        LocalDate closeDate,
        LocalDate meritPublishDate,
        LocalDate feeCutoffDate,
        AuthPrincipal actor,
        String ipAddr
    ) {
        if (openDate == null || closeDate == null || meritPublishDate == null || feeCutoffDate == null) {
            throw new IllegalArgumentException("All four schedule dates (open_date, close_date, merit_publish_date, fee_cutoff_date) are required.");
        }
        if (!closeDate.isAfter(openDate)) {
            throw new IllegalArgumentException("Application closing date must be after the opening date.");
        }
        if (meritPublishDate.isBefore(openDate)) {
            throw new IllegalArgumentException("Merit publication date cannot be earlier than the application opening date.");
        }
        if (feeCutoffDate.isBefore(openDate)) {
            throw new IllegalArgumentException("Fee cutoff date cannot be earlier than the application opening date.");
        }

        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));
        if (yearLabel != null) {
            String cleanYear = yearLabel.trim();
            if (cleanYear.length() < 2 || cleanYear.length() > 40) {
                throw new IllegalArgumentException("Admission year label must be between 2 and 40 characters (e.g., AY 2027-28).");
            }
            Long currentCycleId = cycle.getCycleId();
            boolean duplicate = cycleRepo.findAll().stream()
                .anyMatch(other -> !Objects.equals(other.getCycleId(), currentCycleId)
                    && other.getYearLabel().equalsIgnoreCase(cleanYear));
            if (duplicate) {
                throw new IllegalArgumentException("An academic cycle with year label '" + cleanYear + "' already exists.");
            }
            cycle.setYearLabel(cleanYear);
        }
        cycle.setOpenDate(openDate);
        cycle.setCloseDate(closeDate);
        cycle.setMeritPublishDate(meritPublishDate);
        cycle.setFeeCutoffDate(feeCutoffDate);
        cycleRepo.save(cycle);

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "academic_cycles",
            String.valueOf(cycle.getCycleId()),
            "SCHEDULE_DATES_UPDATED",
            "Updated " + cycle.getYearLabel() + " schedule: open=" + openDate + ", merit=" + meritPublishDate + ", fee=" + feeCutoffDate + ", close=" + closeDate,
            200,
            ipAddr
        );

        return getScheduleOverview(actor);
    }

    @Transactional
    public Map<String, Object> createAnnouncement(
        String title,
        String message,
        String priority,
        boolean pinned,
        LocalDate deadlineDate,
        AuthPrincipal actor,
        String ipAddr
    ) {
        String cleanTitle = title == null ? "" : title.trim();
        String cleanMessage = message == null ? "" : message.trim();
        if (cleanTitle.isBlank() || cleanMessage.isBlank()) {
            throw new IllegalArgumentException("Announcement title and message are required.");
        }

        String normPriority = (priority == null || priority.isBlank())
            ? "IMPORTANT"
            : priority.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("HIGH", "IMPORTANT", "INFO").contains(normPriority)) {
            normPriority = "IMPORTANT";
        }

        Announcement a = new Announcement();
        a.setTitle(cleanTitle);
        a.setMessage(cleanMessage);
        a.setPriority(normPriority);
        a.setPinned(pinned);
        a.setActive(true);
        a.setDeadlineDate(deadlineDate);
        a.setCreatedByEmail(actor.email());
        a = announcementRepo.save(a);

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "announcements",
            String.valueOf(a.getAnnouncementId()),
            "ANNOUNCEMENT_PUBLISHED",
            "Published [" + normPriority + "] notice: " + cleanTitle,
            201,
            ipAddr
        );

        return toAnnouncementMap(a);
    }

    @Transactional
    public void deleteAnnouncement(Long announcementId, AuthPrincipal actor, String ipAddr) {
        Announcement existing = announcementRepo.findById(announcementId)
            .orElseThrow(() -> new NoSuchElementException("Announcement not found: " + announcementId));
        String title = existing.getTitle();
        announcementRepo.delete(existing);

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "announcements",
            String.valueOf(announcementId),
            "ANNOUNCEMENT_DELETED",
            "Removed announcement: " + title,
            200,
            ipAddr
        );
    }

    @Transactional
    public Map<String, Object> sendPersonalDeadlineReminder(AuthPrincipal actor, String ipAddr) {
        User user = userRepo.findById(actor.userId())
            .orElseThrow(() -> new NoSuchElementException("User account not found."));
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));

        String subject = "EduAdmit Deadline Reminder (" + cycle.getYearLabel() + ")";
        StringBuilder body = new StringBuilder();
        body.append("Hello ").append(user.getFullName()).append(", here is your ").append(cycle.getYearLabel())
            .append(" admission timeline reminder: Application Window ").append(cycle.getOpenDate())
            .append(" to ").append(cycle.getCloseDate())
            .append(" | Merit List: ").append(cycle.getMeritPublishDate())
            .append(" | Fee Cutoff: ").append(cycle.getFeeCutoffDate()).append(".");

        profileRepo.findByUser_UserId(user.getUserId()).ifPresent(profile ->
            appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId())
                .ifPresent(app -> {
                    body.append(" Current Application ").append(app.getApplicationNo())
                        .append(" status: ").append(app.getStatus().name()).append(".");
                    allocRepo.findByApplication_AppIdOrderByAllocIdDesc(app.getAppId()).stream()
                        .filter(al -> al.getStatus() == Enums.AllocStatusEnum.OFFERED && al.getExpiresAt() != null)
                        .findFirst()
                        .ifPresent(offer -> body.append(" Seat lock expires at: ")
                            .append(offer.getExpiresAt().toString()).append("."));
                })
        );

        NotificationRecord record = emailNotificationService.sendEmailNotification(user, subject, body.toString());

        auditService.log(
            user.getUserId(),
            user.getEmail(),
            user.getRole().name(),
            "notifications",
            String.valueOf(record.getNotifId()),
            "DEADLINE_REMINDER_SENT",
            "Applicant requested email deadline summary for " + cycle.getYearLabel(),
            200,
            ipAddr
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sent", true);
        out.put("notif_id", record.getNotifId());
        out.put("email", user.getEmail());
        out.put("subject", subject);
        out.put("message", body.toString());
        return out;
    }

    @Transactional
    public Map<String, Object> broadcastDeadlineReminders(
        String customSubject,
        String customMessage,
        AuthPrincipal actor,
        String ipAddr
    ) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));

        String subject = (customSubject != null && !customSubject.isBlank())
            ? customSubject.trim()
            : "Important Admission Deadline Reminder - " + cycle.getYearLabel();
        String message = (customMessage != null && !customMessage.isBlank())
            ? customMessage.trim()
            : "Reminder for " + cycle.getYearLabel() + " applicants: Application portal closes on "
                + cycle.getCloseDate() + ", Merit List publishes on " + cycle.getMeritPublishDate()
                + ", and Admission Fee settlement closes on " + cycle.getFeeCutoffDate()
                + ". Complete pending uploads and fee steps on time.";

        List<User> applicants = userRepo.findByRoleAndActiveTrue(Enums.RoleEnum.APPLICANT);
        int sentCount = 0;
        for (User applicant : applicants) {
            emailNotificationService.sendEmailNotification(applicant, subject, message);
            sentCount++;
        }

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "notifications",
            cycle.getYearLabel(),
            "DEADLINE_REMINDER_BROADCAST",
            "Dispatched deadline reminder email to " + sentCount + " active applicant(s): " + subject,
            200,
            ipAddr
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("recipients_notified", sentCount);
        out.put("subject", subject);
        out.put("message", message);
        return out;
    }

    private Map<String, Object> buildMilestone(
        String key, String title, LocalDate targetDate, LocalDate today, String description
    ) {
        long daysRemaining = ChronoUnit.DAYS.between(today, targetDate);
        String status;
        if (daysRemaining < 0) {
            status = "PASSED";
        } else if (daysRemaining == 0) {
            status = "TODAY";
        } else if (daysRemaining <= 7) {
            status = "DUE_SOON";
        } else {
            status = "UPCOMING";
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key);
        m.put("title", title);
        m.put("date", targetDate.toString());
        m.put("days_remaining", daysRemaining);
        m.put("status", status);
        m.put("description", description);
        return m;
    }

    private List<Map<String, Object>> buildReminders(
        AcademicCycle cycle, LocalDate today, AuthPrincipal principal
    ) {
        List<Map<String, Object>> list = new ArrayList<>();

        long daysToOpen = ChronoUnit.DAYS.between(today, cycle.getOpenDate());
        long daysToClose = ChronoUnit.DAYS.between(today, cycle.getCloseDate());
        long daysToMerit = ChronoUnit.DAYS.between(today, cycle.getMeritPublishDate());
        long daysToFee = ChronoUnit.DAYS.between(today, cycle.getFeeCutoffDate());

        if (daysToOpen > 0) {
            list.add(reminderRow(
                "OPENING_WINDOW",
                "Prepare Documents Before Portal Opening",
                cycle.getOpenDate().toString(),
                daysToOpen,
                urgencyFor(daysToOpen),
                "Application intake opens in " + daysToOpen + " day(s). Keep Class X/XII marksheets, Photo ID & Entrance scorecard ready."
            ));
        }

        list.add(reminderRow(
            "CLOSING_DEADLINE",
            "Application Submission & Document Upload Cutoff",
            cycle.getCloseDate().toString(),
            daysToClose,
            urgencyFor(daysToClose),
            daysToClose >= 0
                ? "Final submission closes in " + daysToClose + " day(s) (" + cycle.getCloseDate() + ")."
                : "Application window closed on " + cycle.getCloseDate() + "."
        ));

        list.add(reminderRow(
            "MERIT_PUBLISH",
            "Merit Rank List Announcement",
            cycle.getMeritPublishDate().toString(),
            daysToMerit,
            urgencyFor(daysToMerit),
            daysToMerit >= 0
                ? "Automated 40/60 merit ranks publish in " + daysToMerit + " day(s) (" + cycle.getMeritPublishDate() + ")."
                : "Merit publication date (" + cycle.getMeritPublishDate() + ") has passed."
        ));

        list.add(reminderRow(
            "FEE_CUTOFF",
            "Admission Tuition Fee Settlement Deadline",
            cycle.getFeeCutoffDate().toString(),
            daysToFee,
            urgencyFor(daysToFee),
            daysToFee >= 0
                ? "Allotted seat confirmation & fee payment closes in " + daysToFee + " day(s) (" + cycle.getFeeCutoffDate() + ")."
                : "Fee settlement cutoff (" + cycle.getFeeCutoffDate() + ") has passed."
        ));

        if (principal != null && principal.role() == Enums.RoleEnum.APPLICANT) {
            profileRepo.findByUser_UserId(principal.userId()).ifPresent(profile ->
                appRepo.findByApplicant_ProfileIdAndCycle_CycleId(profile.getProfileId(), cycle.getCycleId())
                    .ifPresent(app -> {
                        if (app.getStatus() == Enums.AppStatusEnum.DRAFT) {
                            list.add(0, reminderRow(
                                "PERSONAL_DRAFT",
                                "Complete & Submit Your Draft Application (" + app.getApplicationNo() + ")",
                                cycle.getCloseDate().toString(),
                                daysToClose,
                                "CRITICAL",
                                "Your application is still in DRAFT state. Pay ₹1,000 application fee and click Submit before " + cycle.getCloseDate() + "."
                            ));
                        }
                        allocRepo.findByApplication_AppIdOrderByAllocIdDesc(app.getAppId()).stream()
                            .filter(al -> al.getStatus() == Enums.AllocStatusEnum.OFFERED && al.getExpiresAt() != null)
                            .findFirst()
                            .ifPresent(offer -> {
                                LocalDate expDate = offer.getExpiresAt().atZone(ZoneOffset.UTC).toLocalDate();
                                long expDays = ChronoUnit.DAYS.between(today, expDate);
                                list.add(0, reminderRow(
                                    "SEAT_LOCK_72H",
                                    "72-Hour Seat Offer Lock Window (" + offer.getProgram().getCode() + ")",
                                    expDate.toString(),
                                    expDays,
                                    "CRITICAL",
                                    "Confirm your allotted seat in " + offer.getProgram().getTitle() + " by settling the admission fee before " + expDate + "."
                                ));
                            });
                    })
            );
        }

        return list;
    }

    private String urgencyFor(long daysRemaining) {
        if (daysRemaining < 0) return "COMPLETED";
        if (daysRemaining <= 7) return "CRITICAL";
        if (daysRemaining <= 21) return "SOON";
        return "UPCOMING";
    }

    private Map<String, Object> reminderRow(
        String key, String title, String dueDate, long daysRemaining, String urgency, String message
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("reminder_key", key);
        m.put("title", title);
        m.put("due_date", dueDate);
        m.put("days_remaining", daysRemaining);
        m.put("urgency", urgency);
        m.put("channel", "EMAIL + PORTAL");
        m.put("message", message);
        return m;
    }

    private Map<String, Object> toAnnouncementMap(Announcement a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("announcement_id", a.getAnnouncementId());
        m.put("title", a.getTitle());
        m.put("message", a.getMessage());
        m.put("priority", a.getPriority());
        m.put("pinned", a.isPinned());
        m.put("deadline_date", a.getDeadlineDate() != null ? a.getDeadlineDate().toString() : null);
        m.put("created_by_email", a.getCreatedByEmail());
        m.put("created_at", a.getCreatedAt().toString());
        return m;
    }
}
