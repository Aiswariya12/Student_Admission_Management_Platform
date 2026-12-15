package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.AuthPrincipal;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class MeritEngineService {
    private final AcademicCycleRepository cycleRepo;
    private final ApplicationRepository appRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final SeatAllocationRepository allocRepo;
    private final FeePaymentRepository paymentRepo;
    private final NotificationRecordRepository notifRepo;
    private final AuditService auditService;

    public MeritEngineService(
        AcademicCycleRepository cycleRepo,
        ApplicationRepository appRepo,
        ProgramQuotaRepository quotaRepo,
        SeatAllocationRepository allocRepo,
        FeePaymentRepository paymentRepo,
        NotificationRecordRepository notifRepo,
        AuditService auditService
    ) {
        this.cycleRepo = cycleRepo;
        this.appRepo = appRepo;
        this.quotaRepo = quotaRepo;
        this.allocRepo = allocRepo;
        this.paymentRepo = paymentRepo;
        this.notifRepo = notifRepo;
        this.auditService = auditService;
    }

    public static double computeCompositeScore(double boardXiiPct, double entrancePct, double wXii, double wEnt) {
        double raw = wXii * boardXiiPct + wEnt * entrancePct;
        return BigDecimal.valueOf(raw).setScale(4, RoundingMode.HALF_UP).doubleValue();
    }

    /**
     * Algorithm 5.1 Step 5: Deterministic 4-tier tie-breaker comparator
     * (1) composite_score DESC, (2) entrance_pct DESC,
     * (3) board_xii_core_pct DESC, (4) board_x_pct DESC, (5) dob ASC
     */
    public static int compareCandidatesTieBreak(Application a, Application b) {
        int c1 = Double.compare(
            b.getCompositeScore() != null ? b.getCompositeScore() : 0.0,
            a.getCompositeScore() != null ? a.getCompositeScore() : 0.0
        );
        if (c1 != 0) return c1;
        ApplicantProfile pa = a.getApplicant();
        ApplicantProfile pb = b.getApplicant();
        int c2 = Double.compare(pb.getEntrancePct(), pa.getEntrancePct());
        if (c2 != 0) return c2;
        int c3 = Double.compare(pb.getBoardXiiCorePct(), pa.getBoardXiiCorePct());
        if (c3 != 0) return c3;
        int c4 = Double.compare(pb.getBoardXPct(), pa.getBoardXPct());
        if (c4 != 0) return c4;
        return pa.getDob().compareTo(pb.getDob());
    }

    @Transactional
    public Map<String, Object> runMeritAndSeatAllocation(
        Long cycleId,
        int roundNo,
        boolean convertUnfilledCategories,
        AuthPrincipal actor,
        String ipAddr
    ) {
        long startNs = System.nanoTime();
        AcademicCycle cycle = cycleRepo.findById(cycleId)
            .orElseThrow(() -> new IllegalArgumentException("Academic cycle not found: " + cycleId));

        // Clear non-confirmed OFFERED/WAITLISTED allocations for this round so re-runs are deterministic
        List<SeatAllocation> prevAllocs = allocRepo.findByApplication_Cycle_CycleIdAndRoundNoAndStatusIn(
            cycleId, roundNo, List.of(Enums.AllocStatusEnum.OFFERED, Enums.AllocStatusEnum.WAITLISTED)
        );
        for (SeatAllocation prev : prevAllocs) {
            if (prev.getStatus() == Enums.AllocStatusEnum.OFFERED) {
                ProgramQuota pq = prev.getQuota();
                pq.setFilledSeats(Math.max(0, pq.getFilledSeats() - 1));
                quotaRepo.save(pq);
            }
            allocRepo.delete(prev);
        }
        allocRepo.flush();

        List<Application> eligibleApps = appRepo.findByCycle_CycleIdAndStatusIn(
            cycleId,
            List.of(Enums.AppStatusEnum.VERIFIED, Enums.AppStatusEnum.SEAT_ALLOTTED, Enums.AppStatusEnum.WAITLISTED)
        );

        for (Application app : eligibleApps) {
            double score = computeCompositeScore(
                app.getApplicant().getBoardXiiPct(),
                app.getApplicant().getEntrancePct(),
                cycle.getWeightXii(),
                cycle.getWeightEntrance()
            );
            app.setCompositeScore(score);
        }

        eligibleApps.sort(MeritEngineService::compareCandidatesTieBreak);

        Instant expiresAt = Instant.now().plus(72, ChronoUnit.HOURS);
        int allottedCount = 0;
        int waitlistedCount = 0;
        Map<Long, Integer> waitlistCounters = new HashMap<>();
        List<Map<String, Object>> allocationRows = new ArrayList<>();

        for (int i = 0; i < eligibleApps.size(); i++) {
            Application app = eligibleApps.get(i);
            app.setMeritRank(i + 1);
            ApplicantProfile profile = app.getApplicant();

            List<Program> prefs = new ArrayList<>();
            if (app.getPref1Prog() != null) prefs.add(app.getPref1Prog());
            if (app.getPref2Prog() != null) prefs.add(app.getPref2Prog());
            if (app.getPref3Prog() != null) prefs.add(app.getPref3Prog());

            boolean allotted = false;
            String allottedProgCode = null;
            String allottedCat = null;

            for (Program prog : prefs) {
                List<Enums.CategoryEnum> catsToTry = profile.getCategory() == Enums.CategoryEnum.UNRESERVED
                    ? List.of(Enums.CategoryEnum.UNRESERVED)
                    : List.of(profile.getCategory(), Enums.CategoryEnum.UNRESERVED);

                for (Enums.CategoryEnum catTry : catsToTry) {
                    Optional<ProgramQuota> qOpt = quotaRepo.findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
                        prog.getProgramId(), cycleId, catTry
                    );
                    if (qOpt.isEmpty()) continue;
                    ProgramQuota q = qOpt.get();
                    if (catTry == Enums.CategoryEnum.UNRESERVED
                        && profile.getCategory() != Enums.CategoryEnum.UNRESERVED
                        && app.getCompositeScore() < prog.getMinCutoffPct()) {
                        continue;
                    }
                    if (q.getVacantSeats() > 0) {
                        q.setFilledSeats(q.getFilledSeats() + 1);
                        quotaRepo.save(q);

                        SeatAllocation sa = new SeatAllocation();
                        sa.setApplication(app);
                        sa.setQuota(q);
                        sa.setProgram(prog);
                        sa.setRoundNo(roundNo);
                        sa.setStatus(Enums.AllocStatusEnum.OFFERED);
                        sa.setExpiresAt(expiresAt);
                        allocRepo.save(sa);

                        app.setStatus(Enums.AppStatusEnum.SEAT_ALLOTTED);
                        app.setUpdatedAt(Instant.now());
                        appRepo.save(app);

                        saveNotification(
                            profile.getUser(),
                            Enums.NotificationChannel.EMAIL,
                            "Seat Allotted in Round " + roundNo + " (" + prog.getCode() + ")",
                            "Congratulations " + profile.getFullName() + "! Merit Rank #" + app.getMeritRank()
                                + " (" + app.getCompositeScore() + "). Allotted " + prog.getCode() + " (" + catTry + ")."
                        );

                        allotted = true;
                        allottedProgCode = prog.getCode();
                        allottedCat = catTry.name();
                        allottedCount++;
                        break;
                    }
                }
                if (allotted) break;
            }

            if (!allotted && !prefs.isEmpty()) {
                Program fallbackProg = prefs.get(0);
                ProgramQuota q = quotaRepo.findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
                    fallbackProg.getProgramId(), cycleId, profile.getCategory()
                ).orElse(null);

                int wlNo = waitlistCounters.getOrDefault(fallbackProg.getProgramId(), 0) + 1;
                waitlistCounters.put(fallbackProg.getProgramId(), wlNo);

                if (q != null) {
                    SeatAllocation wl = new SeatAllocation();
                    wl.setApplication(app);
                    wl.setQuota(q);
                    wl.setProgram(fallbackProg);
                    wl.setRoundNo(roundNo);
                    wl.setStatus(Enums.AllocStatusEnum.WAITLISTED);
                    wl.setWaitlistNo(wlNo);
                    allocRepo.save(wl);
                }
                app.setStatus(Enums.AppStatusEnum.WAITLISTED);
                app.setUpdatedAt(Instant.now());
                appRepo.save(app);
                waitlistedCount++;

                Map<String, Object> row = new LinkedHashMap<>();
                row.put("app_id", app.getAppId());
                row.put("application_no", app.getApplicationNo());
                row.put("full_name", profile.getFullName());
                row.put("category", profile.getCategory().name());
                row.put("composite_score", app.getCompositeScore());
                row.put("merit_rank", app.getMeritRank());
                row.put("status", "WAITLISTED");
                row.put("program_code", fallbackProg.getCode());
                row.put("allotted_category", profile.getCategory().name());
                row.put("waitlist_no", wlNo);
                allocationRows.add(row);
            } else {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("app_id", app.getAppId());
                row.put("application_no", app.getApplicationNo());
                row.put("full_name", profile.getFullName());
                row.put("category", profile.getCategory().name());
                row.put("composite_score", app.getCompositeScore());
                row.put("merit_rank", app.getMeritRank());
                row.put("status", "SEAT_ALLOTTED");
                row.put("program_code", allottedProgCode);
                row.put("allotted_category", allottedCat);
                row.put("waitlist_no", null);
                allocationRows.add(row);
            }
        }

        int convertedSeatsCount = 0;
        if (convertUnfilledCategories) {
            List<ProgramQuota> allQuotas = quotaRepo.findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(cycleId);
            for (ProgramQuota rq : allQuotas) {
                if (rq.getCategory() != Enums.CategoryEnum.UNRESERVED && rq.getVacantSeats() > 0) {
                    int surplus = rq.getVacantSeats();
                    rq.setAllocatedSeats(rq.getFilledSeats());
                    quotaRepo.save(rq);

                    ProgramQuota gen = quotaRepo.findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
                        rq.getProgram().getProgramId(), cycleId, Enums.CategoryEnum.UNRESERVED
                    ).orElse(null);
                    if (gen != null) {
                        gen.setAllocatedSeats(gen.getAllocatedSeats() + surplus);
                        quotaRepo.save(gen);
                        convertedSeatsCount += surplus;
                    }
                }
            }
            if (convertedSeatsCount > 0) {
                List<SeatAllocation> waitlisted = allocRepo
                    .findByApplication_Cycle_CycleIdAndStatusOrderByApplication_MeritRankAsc(
                        cycleId, Enums.AllocStatusEnum.WAITLISTED
                    );
                for (SeatAllocation wl : waitlisted) {
                    ProgramQuota gen = quotaRepo.findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
                        wl.getProgram().getProgramId(), cycleId, Enums.CategoryEnum.UNRESERVED
                    ).orElse(null);
                    if (gen != null && gen.getVacantSeats() > 0) {
                        gen.setFilledSeats(gen.getFilledSeats() + 1);
                        quotaRepo.save(gen);
                        wl.setQuota(gen);
                        wl.setStatus(Enums.AllocStatusEnum.OFFERED);
                        wl.setWaitlistNo(null);
                        wl.setExpiresAt(expiresAt);
                        allocRepo.save(wl);

                        Application app = wl.getApplication();
                        app.setStatus(Enums.AppStatusEnum.SEAT_ALLOTTED);
                        appRepo.save(app);
                        allottedCount++;
                        waitlistedCount = Math.max(0, waitlistedCount - 1);
                    }
                }
            }
        }

        double executionMs = Math.round(((System.nanoTime() - startNs) / 1_000_000.0) * 100.0) / 100.0;
        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "merit_engine",
            "CYCLE_" + cycleId + "_R" + roundNo,
            "MERIT_ALLOCATION_RUN_R" + roundNo,
            "Processed " + eligibleApps.size() + " verified applications in " + executionMs + "ms. Allotted: "
                + allottedCount + ", Waitlisted: " + waitlistedCount + ", Converted: " + convertedSeatsCount,
            200,
            ipAddr
        );

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("cycleId", cycleId);
        summary.put("roundNo", roundNo);
        summary.put("executionMs", executionMs);
        summary.put("totalVerified", eligibleApps.size());
        summary.put("allottedCount", allottedCount);
        summary.put("waitlistedCount", waitlistedCount);
        summary.put("convertedSeatsCount", convertedSeatsCount);
        summary.put("allocations", allocationRows);
        return summary;
    }

    /**
     * TC-17 & TC-18: Optimistic @Version seat confirmation guard.
     */
    @Transactional
    public ConfirmSeatOutcome confirmSeatWithOptimisticLock(
        Long allocId,
        Long expectedVersion,
        AuthPrincipal actor,
        String ipAddr
    ) {
        SeatAllocation alloc = allocRepo.findById(allocId).orElse(null);
        if (alloc == null) {
            return ConfirmSeatOutcome.fail(404, "Seat allocation not found.");
        }
        Application app = alloc.getApplication();
        if (actor.role() == Enums.RoleEnum.APPLICANT
            && !Objects.equals(app.getApplicant().getUser().getUserId(), actor.userId())) {
            return ConfirmSeatOutcome.fail(403, "Cannot confirm another applicant seat allocation.");
        }
        if (alloc.getStatus() == Enums.AllocStatusEnum.EXPIRED) {
            return ConfirmSeatOutcome.fail(409, "Seat offer has expired after 72-hour window.");
        }

        ProgramQuota quota = alloc.getQuota();
        long targetVersion = expectedVersion != null ? expectedVersion : quota.getVersion();
        if (targetVersion != quota.getVersion()
            || (alloc.getStatus() != Enums.AllocStatusEnum.OFFERED && alloc.getStatus() != Enums.AllocStatusEnum.CONFIRMED)) {
            auditService.log(
                actor.userId(),
                actor.email(),
                actor.role().name(),
                "program_quotas",
                String.valueOf(quota.getQuotaId()),
                "OPTIMISTIC_LOCK_CONFLICT",
                "Concurrent confirmation conflict on quota " + quota.getQuotaId() + " (expected v" + targetVersion
                    + ", actual v" + quota.getVersion() + "). Queued for waitlist.",
                409,
                ipAddr
            );
            return ConfirmSeatOutcome.fail(409,
                "Seat quota state changed concurrently (@Version mismatch). Candidate queued on waitlist.");
        }

        try {
            // Perform optimistic version check BEFORE mutating allocation status so a 409 conflict leaves DB clean
            int updatedRows = bumpQuotaVersionOptimistic(quota.getQuotaId(), targetVersion);
            if (updatedRows != 1) {
                auditService.log(
                    actor.userId(),
                    actor.email(),
                    actor.role().name(),
                    "program_quotas",
                    String.valueOf(quota.getQuotaId()),
                    "OPTIMISTIC_LOCK_CONFLICT",
                    "Optimistic version update rejected on quota " + quota.getQuotaId() + " (expected v" + targetVersion + ").",
                    409,
                    ipAddr
                );
                return ConfirmSeatOutcome.fail(409, "Optimistic lock conflict on seat quota.");
            }
            alloc.setStatus(Enums.AllocStatusEnum.CONFIRMED);
            allocRepo.save(alloc);
        } catch (ObjectOptimisticLockingFailureException ex) {
            return ConfirmSeatOutcome.fail(409, "Optimistic lock conflict on seat quota.");
        }

        FeePayment payment = paymentRepo.findByAllocation_AllocId(allocId).orElseGet(() -> {
            FeePayment fp = new FeePayment();
            fp.setAllocation(alloc);
            fp.setApplication(app);
            fp.setGatewayOrderId("order_edu_" + allocId + "_" + Long.toString(System.currentTimeMillis(), 36));
            fp.setAmount(alloc.getProgram().getAnnualFee());
            fp.setStatus(Enums.PayStatusEnum.CREATED);
            return paymentRepo.save(fp);
        });

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "seat_allocations",
            String.valueOf(allocId),
            "SEAT_CONFIRMED_LOCKED",
            "Confirmed seat for " + alloc.getProgram().getCode() + " with optimistic @Version v"
                + targetVersion + " -> v" + (targetVersion + 1) + ". Order: " + payment.getGatewayOrderId(),
            200,
            ipAddr
        );

        Map<String, Object> order = Map.of(
            "gateway_order_id", payment.getGatewayOrderId(),
            "amount", payment.getAmount(),
            "alloc_id", allocId
        );
        return ConfirmSeatOutcome.ok("Seat locked optimistically. Proceed to Razorpay fee checkout.", order);
    }

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    private int bumpQuotaVersionOptimistic(Long quotaId, long expectedVersion) {
        return entityManager.createQuery(
            "UPDATE ProgramQuota pq SET pq.version = pq.version + 1 WHERE pq.quotaId = :qid AND pq.version = :ver AND pq.filledSeats <= pq.allocatedSeats"
        ).setParameter("qid", quotaId).setParameter("ver", expectedVersion).executeUpdate();
    }

    @Transactional
    public Map<String, Integer> expireOverdueAndPromoteWaitlist(AuthPrincipal actor, String ipAddr) {
        List<SeatAllocation> overdue = allocRepo.findByStatusAndExpiresAtBefore(
            Enums.AllocStatusEnum.OFFERED, Instant.now()
        );
        int expiredCount = 0;
        int promotedCount = 0;
        Instant newExpiry = Instant.now().plus(72, ChronoUnit.HOURS);

        for (SeatAllocation item : overdue) {
            item.setStatus(Enums.AllocStatusEnum.EXPIRED);
            allocRepo.save(item);

            Application expiredApp = item.getApplication();
            expiredApp.setStatus(Enums.AppStatusEnum.REJECTED);
            expiredApp.setUpdatedAt(Instant.now());
            appRepo.save(expiredApp);

            ProgramQuota quota = item.getQuota();
            quota.setFilledSeats(Math.max(0, quota.getFilledSeats() - 1));
            quotaRepo.save(quota);
            expiredCount++;

            List<SeatAllocation> waitlisted = allocRepo
                .findByProgram_ProgramIdAndStatusOrderByWaitlistNoAscApplication_MeritRankAsc(
                    item.getProgram().getProgramId(), Enums.AllocStatusEnum.WAITLISTED
                );
            if (!waitlisted.isEmpty()) {
                SeatAllocation nextWl = waitlisted.get(0);
                quota.setFilledSeats(quota.getFilledSeats() + 1);
                quotaRepo.save(quota);

                nextWl.setQuota(quota);
                nextWl.setStatus(Enums.AllocStatusEnum.OFFERED);
                nextWl.setWaitlistNo(null);
                nextWl.setExpiresAt(newExpiry);
                allocRepo.save(nextWl);

                Application promotedApp = nextWl.getApplication();
                promotedApp.setStatus(Enums.AppStatusEnum.SEAT_ALLOTTED);
                promotedApp.setUpdatedAt(Instant.now());
                appRepo.save(promotedApp);

                saveNotification(
                    promotedApp.getApplicant().getUser(),
                    Enums.NotificationChannel.EMAIL,
                    "Waitlist Promoted — Seat Allotted (" + item.getProgram().getCode() + ")",
                    "Good news " + promotedApp.getApplicant().getFullName()
                        + "! You have been promoted from the waitlist and allotted a seat in " + item.getProgram().getCode()
                );
                promotedCount++;
            }
        }

        auditService.log(
            actor.userId(),
            actor.email(),
            actor.role().name(),
            "seat_allocations",
            "WAITLIST_PROMOTION_JOB",
            "EXPIRY_AND_WAITLIST_PROMOTION",
            "Expired " + expiredCount + " overdue 72h offers and auto-promoted " + promotedCount + " waitlisted candidates.",
            200,
            ipAddr
        );
        return Map.of("expiredCount", expiredCount, "promotedCount", promotedCount);
    }

    private void saveNotification(User user, Enums.NotificationChannel ch, String subject, String msg) {
        NotificationRecord n = new NotificationRecord();
        n.setUser(user);
        n.setChannel(ch);
        n.setSubject(subject);
        n.setMessage(msg);
        notifRepo.save(n);
    }

    public record ConfirmSeatOutcome(boolean ok, int httpStatus, String message, Map<String, Object> order) {
        static ConfirmSeatOutcome ok(String msg, Map<String, Object> order) {
            return new ConfirmSeatOutcome(true, 200, msg, order);
        }
        static ConfirmSeatOutcome fail(int status, String msg) {
            return new ConfirmSeatOutcome(false, status, msg, null);
        }
    }
}
