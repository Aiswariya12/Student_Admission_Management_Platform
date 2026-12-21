package com.eduadmit.platform.config;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.service.AuditService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.LocalDate;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {
    private final UserRepository userRepo;
    private final AcademicCycleRepository cycleRepo;
    private final ApplicantProfileRepository profileRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final AnnouncementRepository announcementRepo;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public DataSeeder(
        UserRepository userRepo,
        AcademicCycleRepository cycleRepo,
        ApplicantProfileRepository profileRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        AnnouncementRepository announcementRepo,
        AuditService auditService,
        PasswordEncoder passwordEncoder,
        JdbcTemplate jdbcTemplate,
        DataSource dataSource
    ) {
        this.userRepo = userRepo;
        this.cycleRepo = cycleRepo;
        this.profileRepo = profileRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.announcementRepo = announcementRepo;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @Override
    @Transactional
    public void run(String... args) {
        migrateLegacyCycleTo2027_28();
        seedDefaultAnnouncementsIfEmpty();
        if (userRepo.count() > 0) return;

        String defaultHash = passwordEncoder.encode("EduAdmit@2026");

        createUser("dr.meera.rao@edu.in", defaultHash, "Dr. Meera Rao", Enums.RoleEnum.DOC_VERIFIER);
        User officer = createUser("prof.deshmukh@edu.in", defaultHash, "Prof. S. Deshmukh", Enums.RoleEnum.ADMISSION_OFFICER);
        User admin = createUser("dr.kulkarni@edu.in", defaultHash, "Dr. R. Kulkarni", Enums.RoleEnum.SUPER_ADMIN);

        AcademicCycle cycle = new AcademicCycle();
        cycle.setYearLabel("AY 2027-28");
        cycle.setOpenDate(LocalDate.of(2027, 9, 1));
        cycle.setCloseDate(LocalDate.of(2027, 12, 30));
        cycle.setMeritPublishDate(LocalDate.of(2027, 12, 15));
        cycle.setFeeCutoffDate(LocalDate.of(2027, 12, 28));
        cycle.setActive(true);
        cycle.setWeightXii(0.40);
        cycle.setWeightEntrance(0.60);
        cycle = cycleRepo.save(cycle);

        Program cse = createProgram("BT-CSE", "B.Tech Computer Science & Engg.", "UG - 4 Years", "Dept. of Computer Science & Engg.", 4, 180, 60, 72500, 91.2);
        Program ai = createProgram("BT-AIDS", "B.Tech AI & Data Science", "UG - 4 Years", "Dept. of Artificial Intelligence", 4, 120, 60, 72500, 88.5);
        Program ece = createProgram("BT-ECE", "B.Tech Electronics & Comm.", "UG - 4 Years", "Dept. of Electronics & Comm.", 4, 120, 55, 68000, 82.4);
        Program mech = createProgram("BT-MECH", "B.Tech Mechanical Engineering", "UG - 4 Years", "Dept. of Mechanical Engineering", 4, 60, 50, 62000, 74.0);
        Program mca = createProgram("PG-MCA", "Master of Computer Applications", "PG - 2 Years", "School of Computing & IT", 2, 90, 55, 55000, 80.1);
        Program mba = createProgram("PG-MBA", "MBA Tech Management", "PG - 2 Years", "School of Business Studies", 2, 120, 50, 75000, 76.5);

        List<Program> programs = List.of(cse, ai, ece, mech, mca, mba);
        Enums.CategoryEnum[] cats = {
            Enums.CategoryEnum.UNRESERVED, Enums.CategoryEnum.OBC, Enums.CategoryEnum.SC, Enums.CategoryEnum.ST, Enums.CategoryEnum.EWS
        };
        double[] pcts = {0.40, 0.27, 0.15, 0.075, 0.105};
        double[] deltas = {0.0, -5.6, -12.8, -18.1, -3.4};

        for (Program prog : programs) {
            int remaining = prog.getTotalIntake();
            for (int i = 0; i < cats.length; i++) {
                int seats = (i == cats.length - 1) ? remaining : (int) Math.round(prog.getTotalIntake() * pcts[i]);
                remaining -= seats;
                ProgramQuota q = new ProgramQuota();
                q.setProgram(prog);
                q.setCycle(cycle);
                q.setCategory(cats[i]);
                q.setAllocatedSeats(seats);
                q.setFilledSeats(0);
                q.setCutoffScore(Math.round((prog.getPrevYearCutoff() + deltas[i]) * 100.0) / 100.0);
                quotaRepo.save(q);
            }
        }

        auditService.log(admin.getUserId(), admin.getEmail(), admin.getRole().name(),
            "academic_cycles", String.valueOf(cycle.getCycleId()), "CYCLE_INITIALIZED",
            "Academic Cycle AY 2027-28 activated with 40/60 merit weighting and 5-category statutory quotas.",
            200, "127.0.0.1");
        auditService.log(officer.getUserId(), officer.getEmail(), officer.getRole().name(),
            "program_quotas", String.valueOf(cse.getProgramId()), "QUOTA_MATRIX_PUBLISHED",
            "Live seat matrix opened across 6 UG/PG programs (690 total seats).",
            200, "127.0.0.1");
    }

    private void migrateLegacyCycleTo2027_28() {
        List<AcademicCycle> cycles = cycleRepo.findAll();
        boolean has2027Cycle = cycles.stream().anyMatch(c -> "AY 2027-28".equals(c.getYearLabel()));
        if (!has2027Cycle) {
            for (AcademicCycle cycle : cycles) {
                if ("AY 2026-27".equals(cycle.getYearLabel())) {
                    cycle.setYearLabel("AY 2027-28");
                    cycle.setOpenDate(LocalDate.of(2027, 9, 1));
                    cycle.setCloseDate(LocalDate.of(2027, 12, 30));
                    cycle.setMeritPublishDate(LocalDate.of(2027, 12, 15));
                    cycle.setFeeCutoffDate(LocalDate.of(2027, 12, 28));
                    cycleRepo.save(cycle);
                }
            }
        }
        for (ApplicantProfile profile : profileRepo.findAll()) {
            if ("JEE Main 2026".equals(profile.getEntranceExam()) && profile.getEntrancePct() == 0.0) {
                profile.setEntranceExam("JEE Main 2027");
                profileRepo.save(profile);
            }
        }
        try (Connection conn = dataSource.getConnection()) {
            String dbName = conn.getMetaData().getDatabaseProductName();
            if (dbName != null && dbName.toLowerCase().contains("mysql")) {
                jdbcTemplate.execute("ALTER TABLE fee_payments MODIFY COLUMN alloc_id BIGINT NULL");
            }
            jdbcTemplate.execute("UPDATE fee_payments SET fee_type = 'ADMISSION_FEE' WHERE fee_type IS NULL");
        } catch (Exception ignored) {}
    }

    private void seedDefaultAnnouncementsIfEmpty() {
        if (announcementRepo.count() > 0) return;
        Announcement a1 = new Announcement();
        a1.setTitle("AY 2027-28 Online Admission Schedule Published");
        a1.setMessage("B.Tech, MCA & MBA online applications open 2027-09-01 and close 2027-12-30. Complete your 4-step form and mandatory document uploads well ahead of cutoff.");
        a1.setPriority("HIGH");
        a1.setPinned(true);
        a1.setActive(true);
        a1.setDeadlineDate(LocalDate.of(2027, 12, 30));
        a1.setCreatedByEmail("dr.kulkarni@edu.in");
        announcementRepo.save(a1);

        Announcement a2 = new Announcement();
        a2.setTitle("Merit List Publication & 72-Hour Seat Confirmation Rule");
        a2.setMessage("Provisional composite merit lists (40% Class XII + 60% Entrance) release on 2027-12-15. Allotted candidates must settle admission fees within 72 hours (or before 2027-12-28).");
        a2.setPriority("IMPORTANT");
        a2.setPinned(false);
        a2.setActive(true);
        a2.setDeadlineDate(LocalDate.of(2027, 12, 28));
        a2.setCreatedByEmail("prof.deshmukh@edu.in");
        announcementRepo.save(a2);
    }

    private User createUser(String email, String hash, String name, Enums.RoleEnum role) {
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(hash);
        u.setFullName(name);
        u.setRole(role);
        u.setActive(true);
        u.setOtpVerified(true);
        return userRepo.save(u);
    }

    private Program createProgram(
        String code, String title, String level, String dept, int dur, int intake, double minCut, int fee, double prevCut
    ) {
        Program p = new Program();
        p.setCode(code);
        p.setTitle(title);
        p.setDegreeLevel(level);
        p.setDepartment(dept);
        p.setDurationYears(dur);
        p.setTotalIntake(intake);
        p.setMinCutoffPct(minCut);
        p.setAnnualFee(fee);
        p.setPrevYearCutoff(prevCut);
        return programRepo.save(p);
    }
}
