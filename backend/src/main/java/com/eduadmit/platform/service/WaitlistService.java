package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.AuthPrincipal;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class WaitlistService {
    private final AcademicCycleRepository cycleRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final SeatAllocationRepository allocRepo;
    private final ApplicationRepository appRepo;
    private final EmailNotificationService emailNotificationService;
    private final AuditService auditService;

    public WaitlistService(
        AcademicCycleRepository cycleRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        SeatAllocationRepository allocRepo,
        ApplicationRepository appRepo,
        EmailNotificationService emailNotificationService,
        AuditService auditService
    ) {
        this.cycleRepo = cycleRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.allocRepo = allocRepo;
        this.appRepo = appRepo;
        this.emailNotificationService = emailNotificationService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getWaitlistOverview(String programCodeFilter) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));

        String normProg = programCodeFilter != null ? programCodeFilter.trim().toUpperCase(Locale.ROOT) : "";
        List<SeatAllocation> waitlisted = allocRepo
            .findByApplication_Cycle_CycleIdAndStatusOrderByApplication_MeritRankAsc(
                cycle.getCycleId(), Enums.AllocStatusEnum.WAITLISTED
            );

        List<ProgramQuota> cycleQuotas = quotaRepo
            .findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(cycle.getCycleId());

        Map<Long, List<ProgramQuota>> quotasByProg = new HashMap<>();
        for (ProgramQuota q : cycleQuotas) {
            quotasByProg.computeIfAbsent(q.getProgram().getProgramId(), k -> new ArrayList<>()).add(q);
        }

        List<Map<String, Object>> waitlistRows = new ArrayList<>();
        int eligibleNowCount = 0;

        for (SeatAllocation sa : waitlisted) {
            Program prog = sa.getProgram();
            if (!normProg.isBlank() && !"ALL".equals(normProg) && !prog.getCode().equalsIgnoreCase(normProg)) {
                continue;
            }
            Application app = sa.getApplication();
            ApplicantProfile profile = app.getApplicant();
            ProgramQuota matchQuota = findMatchingVacantQuota(app, prog, cycle.getCycleId());
            boolean eligibleNow = matchQuota != null && matchQuota.getVacantSeats() > 0;
            if (eligibleNow) eligibleNowCount++;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("alloc_id", sa.getAllocId());
            row.put("app_id", app.getAppId());
            row.put("application_no", app.getApplicationNo());
            row.put("full_name", profile.getFullName());
            row.put("email", profile.getUser().getEmail());
            row.put("category", profile.getCategory().name());
            row.put("program_code", prog.getCode());
            row.put("program_title", prog.getTitle());
            row.put("quota_category", sa.getQuota().getCategory().name());
            row.put("round_no", sa.getRoundNo());
            row.put("waitlist_no", sa.getWaitlistNo());
            row.put("merit_rank", app.getMeritRank());
            row.put("composite_score", app.getCompositeScore());
            row.put("vacant_seats", sa.getQuota().getVacantSeats());
            row.put("eligible_now", eligibleNow);
            row.put("eligible_quota", matchQuota != null ? matchQuota.getCategory().name() : null);
            waitlistRows.add(row);
        }

        List<Map<String, Object>> seatSummary = new ArrayList<>();
        int totalVacantSeats = 0;
        for (Program prog : programRepo.findAllByOrderByProgramIdAsc()) {
            List<ProgramQuota> pqList = quotasByProg.getOrDefault(prog.getProgramId(), List.of());
            int allocated = pqList.stream().mapToInt(ProgramQuota::getAllocatedSeats).sum();
            int filled = pqList.stream().mapToInt(ProgramQuota::getFilledSeats).sum();
            int vacant = Math.max(0, allocated - filled);
            totalVacantSeats += vacant;
            long wlCount = waitlisted.stream()
                .filter(w -> Objects.equals(w.getProgram().getProgramId(), prog.getProgramId()))
                .count();

            Map<String, Object> sm = new LinkedHashMap<>();
            sm.put("program_id", prog.getProgramId());
            sm.put("program_code", prog.getCode());
            sm.put("program_title", prog.getTitle());
            sm.put("allocated_seats", allocated);
            sm.put("filled_seats", filled);
            sm.put("vacant_seats", vacant);
            sm.put("waitlisted_count", wlCount);
            seatSummary.add(sm);
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total_waitlisted", waitlistRows.size());
        summary.put("eligible_now", eligibleNowCount);
        summary.put("total_vacant_seats", totalVacantSeats);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("cycle", Map.of("cycle_id", cycle.getCycleId(), "year_label", cycle.getYearLabel()));
        out.put("summary", summary);
        out.put("waitlist", waitlistRows);
        out.put("seat_summary", seatSummary);
        return out;
    }

    @Scheduled(initialDelay = 300000, fixedDelay = 300000)
    @Transactional
    public void scheduledWaitlistSeatReconciliation() {
        cycleRepo.findFirstByActiveTrue().ifPresent(cycle ->
            reconcileWaitlistInternal(cycle, null, "127.0.0.1", true)
        );
    }

    @Transactional
    public Map<String, Object> autoSyncWaitlistAndSeats(AuthPrincipal actor, String ipAddr) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));
        return reconcileWaitlistInternal(cycle, actor, ipAddr, false);
    }

    @Transactional
    public Map<String, Object> promoteSingleCandidate(Long allocId, AuthPrincipal actor, String ipAddr) {
        SeatAllocation sa = allocRepo.findById(allocId)
            .orElseThrow(() -> new NoSuchElementException("Waitlist allocation not found: " + allocId));
        if (sa.getStatus() != Enums.AllocStatusEnum.WAITLISTED) {
            throw new IllegalArgumentException("Allocation #" + allocId + " is not currently on the waiting list.");
        }

        Application app = sa.getApplication();
        Program prog = sa.getProgram();
        ProgramQuota targetQuota = findMatchingVacantQuota(app, prog, app.getCycle().getCycleId());
        if (targetQuota == null || targetQuota.getVacantSeats() <= 0) {
            throw new IllegalStateException(
                "No vacant seats currently available in " + prog.getCode() + " for candidate category " + app.getApplicant().getCategory() + "."
            );
        }

        Instant newExpiry = Instant.now().plus(72, ChronoUnit.HOURS);
        promoteAllocationAndNotify(sa, targetQuota, newExpiry);
        reindexWaitlistForCycle(app.getCycle().getCycleId());

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "seat_allocations",
            String.valueOf(allocId),
            "WAITLIST_MANUAL_PROMOTE",
            "Promoted waitlisted candidate " + app.getApplicationNo() + " to " + prog.getCode() + " (" + targetQuota.getCategory() + ").",
            200,
            ipAddr
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("promoted", true);
        out.put("alloc_id", allocId);
        out.put("application_no", app.getApplicationNo());
        out.put("program_code", prog.getCode());
        out.put("quota_category", targetQuota.getCategory().name());
        return out;
    }

    @Transactional
    public Map<String, Object> notifyEligibleWaitlistedCandidates(AuthPrincipal actor, String ipAddr) {
        AcademicCycle cycle = cycleRepo.findFirstByActiveTrue()
            .orElseThrow(() -> new IllegalStateException("No active academic cycle configured."));

        List<SeatAllocation> waitlisted = allocRepo
            .findByApplication_Cycle_CycleIdAndStatusOrderByApplication_MeritRankAsc(
                cycle.getCycleId(), Enums.AllocStatusEnum.WAITLISTED
            );

        int notifiedEligible = 0;
        int notifiedAll = 0;
        for (SeatAllocation sa : waitlisted) {
            Application app = sa.getApplication();
            Program prog = sa.getProgram();
            ProgramQuota matchQuota = findMatchingVacantQuota(app, prog, cycle.getCycleId());
            if (matchQuota != null && matchQuota.getVacantSeats() > 0) {
                emailNotificationService.sendEmailNotification(
                    app.getApplicant().getUser(),
                    "Eligible Seat Opening Alert (" + prog.getCode() + " - " + cycle.getYearLabel() + ")",
                    "Hello " + app.getApplicant().getFullName() + ", a vacant seat is now open in "
                        + prog.getCode() + " (" + matchQuota.getCategory().name() + ") for your waitlist position #"
                        + (sa.getWaitlistNo() != null ? sa.getWaitlistNo() : "-")
                        + ". Log in to EduAdmit to check seat allotment updates."
                );
                notifiedEligible++;
                notifiedAll++;
            } else {
                emailNotificationService.sendEmailNotification(
                    app.getApplicant().getUser(),
                    "Waiting List Status Update (" + prog.getCode() + " - " + cycle.getYearLabel() + ")",
                    "Hello " + app.getApplicant().getFullName() + ", your application " + app.getApplicationNo()
                        + " remains active on the " + prog.getCode() + " waiting list (Position #"
                        + (sa.getWaitlistNo() != null ? sa.getWaitlistNo() : "-")
                        + ", Merit Rank #" + (app.getMeritRank() != null ? app.getMeritRank() : "-") + "). You will be automatically notified when a seat opens."
                );
                notifiedAll++;
            }
        }

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "seat_allocations",
            cycle.getYearLabel(),
            "WAITLIST_CANDIDATES_NOTIFIED",
            "Notified " + notifiedAll + " waitlisted candidate(s) (" + notifiedEligible + " eligible for vacant seats).",
            200,
            ipAddr
        );

        return Map.of(
            "notified_total", notifiedAll,
            "notified_eligible", notifiedEligible
        );
    }

    private Map<String, Object> reconcileWaitlistInternal(
        AcademicCycle cycle,
        AuthPrincipal actor,
        String ipAddr,
        boolean silentIfNoChanges
    ) {
        int expiredCount = 0;
        int promotedCount = 0;
        Instant now = Instant.now();
        Instant newExpiry = now.plus(72, ChronoUnit.HOURS);

        // 1. Release overdue 72h OFFERED seats and automatically restore vacant seats
        List<SeatAllocation> overdue = allocRepo.findByStatusAndExpiresAtBefore(
            Enums.AllocStatusEnum.OFFERED, now
        );
        for (SeatAllocation item : overdue) {
            item.setStatus(Enums.AllocStatusEnum.EXPIRED);
            allocRepo.save(item);

            Application expiredApp = item.getApplication();
            expiredApp.setStatus(Enums.AppStatusEnum.REJECTED);
            expiredApp.setUpdatedAt(now);
            appRepo.save(expiredApp);

            ProgramQuota quota = item.getQuota();
            quota.setFilledSeats(Math.max(0, quota.getFilledSeats() - 1));
            quotaRepo.save(quota);
            expiredCount++;
        }

        // 2. Automatically match vacant seats to eligible waitlisted candidates in merit order
        List<SeatAllocation> waitlisted = allocRepo
            .findByApplication_Cycle_CycleIdAndStatusOrderByApplication_MeritRankAsc(
                cycle.getCycleId(), Enums.AllocStatusEnum.WAITLISTED
            );

        for (SeatAllocation wl : waitlisted) {
            Application app = wl.getApplication();
            Program prog = wl.getProgram();
            ProgramQuota matchQuota = findMatchingVacantQuota(app, prog, cycle.getCycleId());
            if (matchQuota != null && matchQuota.getVacantSeats() > 0) {
                promoteAllocationAndNotify(wl, matchQuota, newExpiry);
                promotedCount++;
            }
        }

        // 3. Re-index remaining waitlist positions sequentially per program
        reindexWaitlistForCycle(cycle.getCycleId());

        if (actor != null && (!silentIfNoChanges || expiredCount > 0 || promotedCount > 0)) {
            auditService.log(
                actor.userId(),
                actor.email(),
                actor.role().name(),
                "seat_allocations",
                "WAITLIST_AUTO_SYNC",
                "WAITLIST_AUTO_SYNCED",
                "Expired " + expiredCount + " overdue offer(s) and auto-promoted " + promotedCount + " eligible waiting-list candidate(s).",
                200,
                ipAddr
            );
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("expired_count", expiredCount);
        out.put("promoted_count", promotedCount);
        out.put("notified_count", promotedCount);
        return out;
    }

    private ProgramQuota findMatchingVacantQuota(Application app, Program prog, Long cycleId) {
        ApplicantProfile profile = app.getApplicant();
        List<Enums.CategoryEnum> catsToTry = profile.getCategory() == Enums.CategoryEnum.UNRESERVED
            ? List.of(Enums.CategoryEnum.UNRESERVED)
            : List.of(profile.getCategory(), Enums.CategoryEnum.UNRESERVED);

        for (Enums.CategoryEnum cat : catsToTry) {
            if (cat == Enums.CategoryEnum.UNRESERVED
                && profile.getCategory() != Enums.CategoryEnum.UNRESERVED
                && (app.getCompositeScore() == null || app.getCompositeScore() < prog.getMinCutoffPct())) {
                continue;
            }
            Optional<ProgramQuota> qOpt = quotaRepo.findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
                prog.getProgramId(), cycleId, cat
            );
            if (qOpt.isPresent() && qOpt.get().getVacantSeats() > 0) {
                return qOpt.get();
            }
        }
        return null;
    }

    private void promoteAllocationAndNotify(SeatAllocation wl, ProgramQuota quota, Instant expiresAt) {
        quota.setFilledSeats(quota.getFilledSeats() + 1);
        quotaRepo.save(quota);

        wl.setQuota(quota);
        wl.setStatus(Enums.AllocStatusEnum.OFFERED);
        wl.setWaitlistNo(null);
        wl.setExpiresAt(expiresAt);
        allocRepo.save(wl);

        Application app = wl.getApplication();
        app.setStatus(Enums.AppStatusEnum.SEAT_ALLOTTED);
        app.setUpdatedAt(Instant.now());
        appRepo.save(app);

        emailNotificationService.sendEmailNotification(
            app.getApplicant().getUser(),
            "Waiting List Promoted - Seat Allotted (" + wl.getProgram().getCode() + ")",
            "Congratulations " + app.getApplicant().getFullName() + "! You have been promoted from the waiting list "
                + "and allotted a seat in " + wl.getProgram().getCode() + " (" + quota.getCategory().name()
                + "). Confirm your seat and settle fees within 72 hours."
        );
    }

    private void reindexWaitlistForCycle(Long cycleId) {
        List<SeatAllocation> remaining = allocRepo
            .findByApplication_Cycle_CycleIdAndStatusOrderByApplication_MeritRankAsc(
                cycleId, Enums.AllocStatusEnum.WAITLISTED
            );
        Map<Long, Integer> seq = new HashMap<>();
        for (SeatAllocation sa : remaining) {
            int nextNo = seq.getOrDefault(sa.getProgram().getProgramId(), 0) + 1;
            seq.put(sa.getProgram().getProgramId(), nextNo);
            if (!Objects.equals(sa.getWaitlistNo(), nextNo)) {
                sa.setWaitlistNo(nextNo);
                allocRepo.save(sa);
            }
        }
    }
}
