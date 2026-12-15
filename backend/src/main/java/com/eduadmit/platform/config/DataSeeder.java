package com.eduadmit.platform.config;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.AuditService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {
    private final UserRepository userRepo;
    private final ApplicantProfileRepository profileRepo;
    private final AcademicCycleRepository cycleRepo;
    private final ProgramRepository programRepo;
    private final ProgramQuotaRepository quotaRepo;
    private final ApplicationRepository appRepo;
    private final DocumentRecordRepository docRepo;
    private final NotificationRecordRepository notifRepo;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
        UserRepository userRepo,
        ApplicantProfileRepository profileRepo,
        AcademicCycleRepository cycleRepo,
        ProgramRepository programRepo,
        ProgramQuotaRepository quotaRepo,
        ApplicationRepository appRepo,
        DocumentRecordRepository docRepo,
        NotificationRecordRepository notifRepo,
        AuditService auditService,
        PasswordEncoder passwordEncoder
    ) {
        this.userRepo = userRepo;
        this.profileRepo = profileRepo;
        this.cycleRepo = cycleRepo;
        this.programRepo = programRepo;
        this.quotaRepo = quotaRepo;
        this.appRepo = appRepo;
        this.docRepo = docRepo;
        this.notifRepo = notifRepo;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepo.count() > 0) return;

        String defaultHash = passwordEncoder.encode("EduAdmit@2026");

        User verifier = createUser("dr.meera.rao@edu.in", defaultHash, "Dr. Meera Rao", Enums.RoleEnum.DOC_VERIFIER);
        User officer = createUser("prof.deshmukh@edu.in", defaultHash, "Prof. S. Deshmukh", Enums.RoleEnum.ADMISSION_OFFICER);
        User admin = createUser("dr.kulkarni@edu.in", defaultHash, "Dr. R. Kulkarni", Enums.RoleEnum.SUPER_ADMIN);

        AcademicCycle cycle = new AcademicCycle();
        cycle.setYearLabel("AY 2026-27");
        cycle.setOpenDate(LocalDate.of(2026, 9, 1));
        cycle.setCloseDate(LocalDate.of(2026, 12, 30));
        cycle.setMeritPublishDate(LocalDate.of(2026, 12, 15));
        cycle.setFeeCutoffDate(LocalDate.of(2026, 12, 28));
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

        Object[][] seeds = {
            {"aarav.sharma2026@student.edu", "Aarav Sharma", "2008-05-14", Enums.CategoryEnum.UNRESERVED, 92.8, 94.2, 94.0, 96.4, "DL01092471", 31420, cse, ai, ece, Enums.AppStatusEnum.VERIFIED},
            {"ananya.iyer@student.edu", "Ananya Iyer", "2008-02-19", Enums.CategoryEnum.UNRESERVED, 96.2, 96.4, 97.0, 99.2, "MH04112201", 4210, cse, ai, ece, Enums.AppStatusEnum.VERIFIED},
            {"kabir.malhotra@student.edu", "Kabir Malhotra", "2008-08-03", Enums.CategoryEnum.UNRESERVED, 94.5, 95.8, 95.3, 98.1, "DL02884122", 11850, cse, ai, ece, Enums.AppStatusEnum.VERIFIED},
            {"riya.deshmukh@student.edu", "Riya Deshmukh", "2007-11-22", Enums.CategoryEnum.EWS, 93.0, 94.6, 94.0, 97.5, "MH09312090", 19300, cse, ece, ai, Enums.AppStatusEnum.VERIFIED},
            {"vikram.yadav@student.edu", "Vikram Yadav", "2008-04-10", Enums.CategoryEnum.OBC, 90.4, 92.8, 91.5, 95.1, "UP07551290", 44120, cse, ai, mech, Enums.AppStatusEnum.VERIFIED},
            {"meghna.chauhan@student.edu", "Meghna Chauhan", "2008-07-28", Enums.CategoryEnum.UNRESERVED, 91.0, 91.5, 92.0, 93.2, "UK03190021", 59800, ai, cse, ece, Enums.AppStatusEnum.VERIFIED},
            {"siddharth.ray@student.edu", "Siddharth Ray", "2008-01-12", Enums.CategoryEnum.SC, 86.0, 88.4, 87.3, 89.7, "OD01442109", 92100, cse, ece, mech, Enums.AppStatusEnum.VERIFIED},
            {"sneha.patel@student.edu", "Sneha Patel", "2008-09-09", Enums.CategoryEnum.OBC, 88.5, 90.0, 89.0, 91.0, "GJ05129088", 72400, ai, ece, mech, Enums.AppStatusEnum.DOC_PENDING},
            {"rohan.verma@student.edu", "Rohan Verma", "2008-06-18", Enums.CategoryEnum.ST, 84.0, 85.2, 84.5, 86.0, "OD02991044", 118500, ece, mech, ai, Enums.AppStatusEnum.SUBMITTED}
        };

        for (int idx = 0; idx < seeds.length; idx++) {
            Object[] s = seeds[idx];
            String email = (String) s[0];
            String name = (String) s[1];
            LocalDate dob = LocalDate.parse((String) s[2]);
            Enums.CategoryEnum cat = (Enums.CategoryEnum) s[3];
            double xPct = (Double) s[4];
            double xiiPct = (Double) s[5];
            double corePct = (Double) s[6];
            double entPct = (Double) s[7];
            String roll = (String) s[8];
            int air = (Integer) s[9];
            Program p1 = (Program) s[10];
            Program p2 = (Program) s[11];
            Program p3 = (Program) s[12];
            Enums.AppStatusEnum appStatus = (Enums.AppStatusEnum) s[13];

            User u = createUser(email, defaultHash, name, Enums.RoleEnum.APPLICANT);
            ApplicantProfile prof = new ApplicantProfile();
            prof.setUser(u);
            prof.setFullName(name);
            prof.setDob(dob);
            prof.setGender(idx % 2 == 0 ? "Male" : "Female");
            prof.setPhone("+91-98765432" + (10 + idx));
            prof.setAddress("Bhubaneswar, Odisha");
            prof.setGuardianName("Guardian of " + name);
            prof.setCategory(cat);
            prof.setBoardXName("CBSE (Central Board)");
            prof.setBoardXPct(xPct);
            prof.setBoardXiiName("CBSE (Central Board)");
            prof.setBoardXiiPct(xiiPct);
            prof.setBoardXiiCorePct(corePct);
            prof.setStream("PCM");
            prof.setEntranceExam("JEE Main 2026");
            prof.setEntranceRollNo(roll);
            prof.setEntrancePct(entPct);
            prof.setAllIndiaRank(air);
            prof = profileRepo.save(prof);

            String appNo = "EDU-2026-0418" + (idx + 2);
            Application app = new Application();
            app.setApplicationNo(appNo);
            app.setApplicant(prof);
            app.setCycle(cycle);
            app.setPref1Prog(p1);
            app.setPref2Prog(p2);
            app.setPref3Prog(p3);
            app.setStatus(appStatus);
            app.setDeclarationAccepted(true);
            app.setSubmittedAt(Instant.now());
            app = appRepo.save(app);

            boolean isVerified = appStatus == Enums.AppStatusEnum.VERIFIED;
            for (Enums.DocTypeEnum dt : Enums.DocTypeEnum.values()) {
                if (dt == Enums.DocTypeEnum.CATEGORY_CERTIFICATE && cat == Enums.CategoryEnum.UNRESERVED) {
                    continue;
                }
                DocumentRecord doc = new DocumentRecord();
                doc.setApplication(app);
                doc.setDocType(dt);
                doc.setFileName(name.toLowerCase().replace(" ", "_") + "_" + dt.name().toLowerCase() + ".pdf");
                doc.setMimeType("application/pdf");
                doc.setFileSize(428190L);
                doc.setFileUrl("/api/v1/documents/preview-sample/" + app.getAppId() + "/" + dt.name());
                doc.setSha256Hash(SecurityUtils.computeSha256((appNo + ":" + dt.name()).getBytes(StandardCharsets.UTF_8)));
                doc.setVerifyStatus(isVerified ? Enums.VerifyStatusEnum.VERIFIED : Enums.VerifyStatusEnum.PENDING);
                if (isVerified) {
                    doc.setVerifierRemarks("All subject marks match official CBSE/NTA records.");
                    doc.setVerifiedBy(verifier);
                    doc.setVerifiedAt(Instant.now());
                }
                docRepo.save(doc);
            }

            if (isVerified) {
                NotificationRecord n = new NotificationRecord();
                n.setUser(u);
                n.setChannel(Enums.NotificationChannel.EMAIL);
                n.setSubject("Documents Verified");
                n.setMessage("All uploaded certificates for " + appNo + " were approved by Dr. Meera Rao.");
                notifRepo.save(n);
            }
        }

        auditService.log(admin.getUserId(), admin.getEmail(), admin.getRole().name(),
            "academic_cycles", String.valueOf(cycle.getCycleId()), "CYCLE_INITIALIZED",
            "Academic Cycle AY 2026-27 activated with 40/60 merit weighting and 5-category statutory quotas.",
            200, "10.24.0.8");
        auditService.log(verifier.getUserId(), verifier.getEmail(), verifier.getRole().name(),
            "documents", "BATCH-01", "DOCUMENTS_BATCH_APPROVED",
            "Verified 7 initial candidate dossiers for Round 1 counseling.",
            200, "10.24.1.14");
        auditService.log(officer.getUserId(), officer.getEmail(), officer.getRole().name(),
            "program_quotas", String.valueOf(cse.getProgramId()), "QUOTA_MATRIX_PUBLISHED",
            "Live seat matrix opened across 6 UG/PG programs (690 total seats).",
            200, "10.24.2.5");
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
