package com.eduadmit.platform;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.SecurityUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class EduAdmitPlatformTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private ApplicationRepository appRepo;
    @Autowired private ProgramQuotaRepository quotaRepo;
    @Autowired private ProgramRepository programRepo;
    @Autowired private SeatAllocationRepository allocRepo;

    @Value("${eduadmit.razorpay.webhook-secret}")
    private String razorpaySecret;

    private static String applicantToken;
    private static String verifierToken;
    private static String officerToken;
    private static String adminToken;
    private static String newApplicantToken;
    private static long newApplicantAppId;
    private static String webhookPayload;
    private static String webhookSig;
    private static String issuedReceiptNo;

    @Test @Order(1)
    void tc01_registerAndVerifyOtp() throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "priya.nair2027@student.edu",
                    "password", "Password@123",
                    "full_name", "Priya Nair",
                    "dob", "2008-03-10",
                    "category", "OBC"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("APPLICANT"))
            .andReturn();

        JsonNode regJson = objectMapper.readTree(reg.getResponse().getContentAsString());
        String otp = regJson.get("otp_preview").asText();

        MvcResult ver = mockMvc.perform(post("/api/v1/auth/verify-otp")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "priya.nair2027@student.edu",
                    "otp", otp
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.verified").value(true))
            .andReturn();

        newApplicantToken = objectMapper.readTree(ver.getResponse().getContentAsString()).get("token").asText();
        assertNotNull(newApplicantToken);
    }

    @Test @Order(2)
    void tc02_loginAllFourRoles() throws Exception {
        String[][] accounts = {
            {"priya.nair2027@student.edu", "Password@123", "APPLICANT"},
            {"dr.meera.rao@edu.in", "EduAdmit@2026", "DOC_VERIFIER"},
            {"prof.deshmukh@edu.in", "EduAdmit@2026", "ADMISSION_OFFICER"},
            {"dr.kulkarni@edu.in", "EduAdmit@2026", "SUPER_ADMIN"}
        };
        for (String[] acc : accounts) {
            MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "email", acc[0],
                        "password", acc[1]
                    ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value(acc[2]))
                .andReturn();

            String token = objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
            switch (acc[2]) {
                case "APPLICANT" -> applicantToken = token;
                case "DOC_VERIFIER" -> verifierToken = token;
                case "ADMISSION_OFFICER" -> officerToken = token;
                case "SUPER_ADMIN" -> adminToken = token;
            }
        }
    }

    @Test @Order(3)
    void tc03_fiveInvalidLoginsLockAccountHttp423() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "locktest@student.edu",
                    "password", "Correct@123",
                    "full_name", "Lock Test"
                ))))
            .andExpect(status().isCreated());

        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "email", "locktest@student.edu",
                        "password", "WrongPassword"
                    ))))
                .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "locktest@student.edu",
                    "password", "WrongPassword"
                ))))
            .andExpect(status().isLocked());
    }

    @Test @Order(4)
    void tc04_belowCutoffBlockedWithoutWrite() throws Exception {
        mockMvc.perform(post("/api/v1/applications")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "action", "SUBMIT",
                    "category", "UNRESERVED",
                    "board_x_pct", 70,
                    "board_xii_pct", 48,
                    "board_xii_core_pct", 48,
                    "entrance_pct", 80,
                    "pref1_prog_id", 1,
                    "declaration_accepted", true
                ))))
            .andExpect(status().isBadRequest());
    }

    @Test @Order(5)
    void tc05_reservedQuotaRelaxedThreshold() throws Exception {
        MvcResult res = mockMvc.perform(get("/api/v1/programs/eligibility?xiiPct=55&entrancePct=88&category=OBC"))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode programs = objectMapper.readTree(res.getResponse().getContentAsString()).get("programs");
        JsonNode cse = programs.get(0);
        assertEquals(55.0, cse.get("effective_cutoff_pct").asDouble());
        assertTrue(cse.get("eligible").asBoolean());
    }

    @Test @Order(6)
    void tc06_saveDraftAndResume() throws Exception {
        MvcResult save = mockMvc.perform(post("/api/v1/applications")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.ofEntries(
                    Map.entry("action", "DRAFT"),
                    Map.entry("gender", "Female"),
                    Map.entry("category", "OBC"),
                    Map.entry("board_x_name", "ICSE"),
                    Map.entry("board_x_pct", 89),
                    Map.entry("board_xii_name", "CBSE"),
                    Map.entry("board_xii_pct", 91),
                    Map.entry("board_xii_core_pct", 90),
                    Map.entry("stream", "PCM"),
                    Map.entry("entrance_exam", "JEE Main 2027"),
                    Map.entry("entrance_pct", 93),
                    Map.entry("all_india_rank", 24500),
                    Map.entry("pref1_prog_id", 1),
                    Map.entry("pref2_prog_id", 2),
                    Map.entry("dpdp_consent", true)
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.application.status").value("DRAFT"))
            .andReturn();

        newApplicantAppId = objectMapper.readTree(save.getResponse().getContentAsString())
            .get("application").get("app_id").asLong();

        mockMvc.perform(get("/api/v1/applicant/dashboard")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.application.app_id").value(newApplicantAppId))
            .andExpect(jsonPath("$.application.status").value("DRAFT"))
            .andExpect(jsonPath("$.profile.gender").value("Female"))
            .andExpect(jsonPath("$.profile.board_x_name").value("ICSE"))
            .andExpect(jsonPath("$.profile.board_xii_name").value("CBSE"))
            .andExpect(jsonPath("$.profile.stream").value("PCM"))
            .andExpect(jsonPath("$.profile.entrance_exam").value("JEE Main 2027"))
            .andExpect(jsonPath("$.profile.all_india_rank").value(24500))
            .andExpect(jsonPath("$.profile.dpdp_consent").value(true));
    }

    @Test @Order(7)
    void tc08_finalSubmitLocksEdits() throws Exception {
        mockMvc.perform(post("/api/v1/applications")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "action", "SUBMIT",
                    "category", "OBC",
                    "board_x_pct", 89,
                    "board_xii_pct", 91,
                    "board_xii_core_pct", 90,
                    "entrance_pct", 93,
                    "pref1_prog_id", 1,
                    "pref2_prog_id", 2,
                    "declaration_accepted", true
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.application.status").value("SUBMITTED"));
    }

    @Test @Order(8)
    void tc07_duplicateSubmissionConflict409() throws Exception {
        mockMvc.perform(post("/api/v1/applications")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "action", "SUBMIT",
                    "category", "OBC",
                    "board_xii_pct", 91,
                    "entrance_pct", 93,
                    "pref1_prog_id", 1,
                    "declaration_accepted", true
                ))))
            .andExpect(status().isConflict());
    }

    @Test @Order(9)
    void tc09_rejectExeAndOversizedFile() throws Exception {
        MockMultipartFile exeFile = new MockMultipartFile(
            "file", "malware.exe", "application/octet-stream", new byte[]{0x4D, 0x5A, (byte) 0x90, 0x00}
        );
        mockMvc.perform(multipart("/api/v1/applications/" + newApplicantAppId + "/documents")
                .file(exeFile)
                .param("doc_type", "CLASS_XII_MARKSHEET")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isBadRequest());

        byte[] bigPdf = new byte[2_300_000];
        System.arraycopy("%PDF-1.4\n".getBytes(), 0, bigPdf, 0, 9);
        MockMultipartFile bigFile = new MockMultipartFile("file", "huge.pdf", "application/pdf", bigPdf);
        mockMvc.perform(multipart("/api/v1/applications/" + newApplicantAppId + "/documents")
                .file(bigFile)
                .param("doc_type", "CLASS_XII_MARKSHEET")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isBadRequest());
    }

    @Test @Order(10)
    void tc10_validPdfUploadStoresSha256() throws Exception {
        byte[] validPdf = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n".getBytes();
        String[] docTypes = {
            "CLASS_X_MARKSHEET", "CLASS_XII_MARKSHEET", "ENTRANCE_SCORECARD",
            "PHOTO_SIGNATURE", "GOVT_PHOTO_ID", "CATEGORY_CERTIFICATE"
        };
        for (String dt : docTypes) {
            MockMultipartFile mf = new MockMultipartFile("file", dt + ".pdf", "application/pdf", validPdf);
            MvcResult res = mockMvc.perform(multipart("/api/v1/applications/" + newApplicantAppId + "/documents")
                    .file(mf)
                    .param("doc_type", dt)
                    .header("Authorization", "Bearer " + newApplicantToken))
                .andExpect(status().isCreated())
                .andReturn();
            String hash = objectMapper.readTree(res.getResponse().getContentAsString())
                .get("document").get("sha256_hash").asText();
            assertEquals(64, hash.length());
        }
    }

    @Test @Order(11)
    void tc12_verifierRaisesQuery() throws Exception {
        MvcResult qRes = mockMvc.perform(get("/api/v1/verifier/queue")
                .header("Authorization", "Bearer " + verifierToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode queue = objectMapper.readTree(qRes.getResponse().getContentAsString()).get("queue");
        long docId = findAppInQueue(queue, newApplicantAppId).get("documents").get(0).get("doc_id").asLong();

        mockMvc.perform(patch("/api/v1/verifier/documents/" + docId)
                .header("Authorization", "Bearer " + verifierToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "status", "QUERY_RAISED",
                    "remarks", "Scan slightly blurred, please re-upload."
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.application_status").value("QUERY_RAISED"));
    }

    @Test @Order(12)
    void tc13_unverifiedApplicantExcludedFromMerit() throws Exception {
        MvcResult run = mockMvc.perform(post("/api/v1/officer/merit/run")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"roundNo\":1}"))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode allocs = objectMapper.readTree(run.getResponse().getContentAsString()).get("allocations");
        for (JsonNode node : allocs) {
            assertNotEquals(newApplicantAppId, node.get("app_id").asLong());
        }
    }

    @Test @Order(13)
    void tc11_verifierApprovesAllDocsTransitionsToVerified() throws Exception {
        MvcResult qRes = mockMvc.perform(get("/api/v1/verifier/queue")
                .header("Authorization", "Bearer " + verifierToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode docs = findAppInQueue(
            objectMapper.readTree(qRes.getResponse().getContentAsString()).get("queue"), newApplicantAppId
        ).get("documents");

        String latestStatus = "";
        for (JsonNode d : docs) {
            MvcResult ok = mockMvc.perform(patch("/api/v1/verifier/documents/" + d.get("doc_id").asLong())
                    .header("Authorization", "Bearer " + verifierToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "status", "VERIFIED",
                        "remarks", "Verified clearly."
                    ))))
                .andExpect(status().isOk())
                .andReturn();
            latestStatus = objectMapper.readTree(ok.getResponse().getContentAsString())
                .get("application_status").asText();
        }
        assertEquals("VERIFIED", latestStatus);
    }

    @Test @Order(14)
    void tc14_computeCompositeScoreRoundedFourDecimals() throws Exception {
        MvcResult run = mockMvc.perform(post("/api/v1/officer/merit/run")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"roundNo\":1}"))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode allocs = objectMapper.readTree(run.getResponse().getContentAsString()).get("allocations");
        JsonNode priya = null;
        for (JsonNode a : allocs) {
            if (a.get("app_id").asLong() == newApplicantAppId) priya = a;
        }
        assertNotNull(priya);
        assertEquals(92.2, priya.get("composite_score").asDouble());
    }

    @Test @Order(15)
    void tc15_deterministicFourTierTieBreaker() throws Exception {
        String tokA = registerVerifySubmit("tieA@student.edu", "Tie Winner", "2008-05-01", 87, 92);
        String tokB = registerVerifySubmit("tieB@student.edu", "Tie Runner", "2008-01-01", 90, 90);
        assertNotNull(tokA);
        assertNotNull(tokB);

        List<Application> submitted = appRepo.findByCycle_CycleIdAndStatusIn(1L, List.of(Enums.AppStatusEnum.SUBMITTED));
        for (Application a : submitted) {
            a.setStatus(Enums.AppStatusEnum.VERIFIED);
            appRepo.save(a);
        }

        MvcResult run = mockMvc.perform(post("/api/v1/officer/merit/run")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"roundNo\":1}"))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode allocs = objectMapper.readTree(run.getResponse().getContentAsString()).get("allocations");
        JsonNode nodeA = null, nodeB = null;
        for (JsonNode n : allocs) {
            if ("Tie Winner".equals(n.get("full_name").asText())) nodeA = n;
            if ("Tie Runner".equals(n.get("full_name").asText())) nodeB = n;
        }
        assertNotNull(nodeA);
        assertNotNull(nodeB);
        assertEquals(nodeA.get("composite_score").asDouble(), nodeB.get("composite_score").asDouble());
        assertTrue(nodeA.get("merit_rank").asInt() < nodeB.get("merit_rank").asInt());
    }

    @Test @Order(16)
    void tc16_convertUnfilledReservedSeats() throws Exception {
        MvcResult run = mockMvc.perform(post("/api/v1/officer/merit/run")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"roundNo\":1,\"convertUnfilledCategories\":true}"))
            .andExpect(status().isOk())
            .andReturn();
        int converted = objectMapper.readTree(run.getResponse().getContentAsString()).get("convertedSeatsCount").asInt();
        assertTrue(converted > 0);
    }

    @Test @Order(17)
    void tc17_acceptSeatWithOptimisticVersionGuard() throws Exception {
        MvcResult dash = mockMvc.perform(get("/api/v1/applicant/dashboard")
                .header("Authorization", "Bearer " + applicantToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode alloc = objectMapper.readTree(dash.getResponse().getContentAsString()).get("allocations").get(0);

        mockMvc.perform(post("/api/v1/allocations/" + alloc.get("alloc_id").asLong() + "/confirm")
                .header("Authorization", "Bearer " + applicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("version", alloc.get("quota_version").asLong()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.order.gateway_order_id").exists());
    }

    @Test @Order(18)
    void tc18_simultaneousConfirmConflict409() throws Exception {
        MvcResult dash = mockMvc.perform(get("/api/v1/applicant/dashboard")
                .header("Authorization", "Bearer " + applicantToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode alloc = objectMapper.readTree(dash.getResponse().getContentAsString()).get("allocations").get(0);

        mockMvc.perform(post("/api/v1/allocations/" + alloc.get("alloc_id").asLong() + "/confirm")
                .header("Authorization", "Bearer " + applicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("version", alloc.get("quota_version").asLong() - 1))))
            .andExpect(status().isConflict());
    }

    @Test @Order(19)
    void tc19_expired72hOfferPromotesWaitlist() throws Exception {
        Application offeredApp = appRepo.findByCycle_CycleIdAndStatusIn(1L, List.of(Enums.AppStatusEnum.SEAT_ALLOTTED)).get(0);
        Program mech = programRepo.findAllByOrderByProgramIdAsc().stream()
            .filter(p -> "BT-MECH".equals(p.getCode())).findFirst().orElseThrow();
        ProgramQuota mechQuota = quotaRepo.findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
            mech.getProgramId(), 1L, Enums.CategoryEnum.UNRESERVED
        ).orElseThrow();

        SeatAllocation expired = new SeatAllocation();
        expired.setApplication(offeredApp);
        expired.setProgram(mech);
        expired.setQuota(mechQuota);
        expired.setRoundNo(1);
        expired.setStatus(Enums.AllocStatusEnum.OFFERED);
        expired.setExpiresAt(Instant.now().minus(1, ChronoUnit.HOURS));
        allocRepo.save(expired);

        Application wlApp = appRepo.findAll().stream()
            .filter(a -> !a.getAppId().equals(offeredApp.getAppId())).findFirst().orElseThrow();
        SeatAllocation wl = new SeatAllocation();
        wl.setApplication(wlApp);
        wl.setProgram(mech);
        wl.setQuota(mechQuota);
        wl.setRoundNo(1);
        wl.setStatus(Enums.AllocStatusEnum.WAITLISTED);
        wl.setWaitlistNo(1);
        allocRepo.save(wl);

        MvcResult res = mockMvc.perform(post("/api/v1/officer/waitlist/promote")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        assertTrue(json.get("expiredCount").asInt() >= 1);
        assertTrue(json.get("promotedCount").asInt() >= 1);
    }

    @Test @Order(20)
    void tc21_tamperedWebhookRejected400() throws Exception {
        MvcResult dash = mockMvc.perform(get("/api/v1/applicant/dashboard")
                .header("Authorization", "Bearer " + applicantToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode payment = objectMapper.readTree(dash.getResponse().getContentAsString()).get("payments").get(0);

        webhookPayload = objectMapper.writeValueAsString(Map.of(
            "event", "payment.captured",
            "payload", Map.of(
                "payment", Map.of(
                    "entity", Map.of(
                        "id", "pay_test_hmac_001",
                        "order_id", payment.get("gateway_order_id").asText(),
                        "amount", payment.get("amount").asInt() * 100
                    )
                )
            )
        ));

        mockMvc.perform(post("/api/v1/webhooks/razorpay")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Razorpay-Signature", "tampered_deadbeef_signature")
                .content(webhookPayload))
            .andExpect(status().isBadRequest());
    }

    @Test @Order(21)
    void tc20_validWebhookEnrollsStudentAndGeneratesReceipt() throws Exception {
        webhookSig = SecurityUtils.signRazorpayPayload(webhookPayload, razorpaySecret);
        MvcResult res = mockMvc.perform(post("/api/v1/webhooks/razorpay")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Razorpay-Signature", webhookSig)
                .content(webhookPayload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.verified").value(true))
            .andExpect(jsonPath("$.application_status").value("ENROLLED"))
            .andReturn();
        issuedReceiptNo = objectMapper.readTree(res.getResponse().getContentAsString()).get("receipt_no").asText();
        assertNotNull(issuedReceiptNo);
    }

    @Test @Order(22)
    void tc22_duplicateWebhookIdempotent() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/razorpay")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Razorpay-Signature", webhookSig)
                .content(webhookPayload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.idempotent").value(true))
            .andExpect(jsonPath("$.receipt_no").value(issuedReceiptNo));
    }

    @Test @Order(23)
    void tc23_offerAndQrDataAvailableAfterEnrollment() throws Exception {
        mockMvc.perform(get("/api/v1/applicant/dashboard")
                .header("Authorization", "Bearer " + applicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.application.status").value("ENROLLED"))
            .andExpect(jsonPath("$.payments[0].status").value("VERIFIED"));
    }

    @Test @Order(24)
    void tc24_applicantBlockedFromAdminCycles403() throws Exception {
        mockMvc.perform(get("/api/admin/cycles")
                .header("Authorization", "Bearer " + applicantToken))
            .andExpect(status().isForbidden());
    }

    @Test @Order(25)
    void tc25_verifierBlockedFromMeritRun403() throws Exception {
        mockMvc.perform(post("/api/v1/officer/merit/run")
                .header("Authorization", "Bearer " + verifierToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"roundNo\":1}"))
            .andExpect(status().isForbidden());
    }

    @Test @Order(26)
    void tc26_sqlInjectionNeutralized() throws Exception {
        mockMvc.perform(get("/api/v1/applicants/search")
                .param("q", "' OR '1'='1'; DROP TABLE users;--")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.results.length()").value(0));
    }

    @Test @Order(27)
    void tc27_xssScriptEscapedInVerifierRemarks() throws Exception {
        MvcResult qRes = mockMvc.perform(get("/api/v1/verifier/queue")
                .header("Authorization", "Bearer " + verifierToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode queue = objectMapper.readTree(qRes.getResponse().getContentAsString()).get("queue");
        long docId = -1;
        for (JsonNode appNode : queue) {
            if (appNode.get("documents").size() > 0) {
                docId = appNode.get("documents").get(0).get("doc_id").asLong();
                break;
            }
        }
        assertTrue(docId > 0);

        MvcResult res = mockMvc.perform(patch("/api/v1/verifier/documents/" + docId)
                .header("Authorization", "Bearer " + verifierToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "status", "VERIFIED",
                    "remarks", "<script>alert(\"xss\")</script> Checked"
                ))))
            .andExpect(status().isOk())
            .andReturn();
        String remarks = objectMapper.readTree(res.getResponse().getContentAsString())
            .get("document").get("verifier_remarks").asText();
        assertFalse(remarks.contains("<script>"));
        assertTrue(remarks.contains("&lt;script&gt;"));
    }

    @Test @Order(28)
    void tc28_exportAnalyticsAndBomSafeCsv() throws Exception {
        mockMvc.perform(get("/api/v1/officer/analytics")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.funnel.fee_paid_enrolled").isNumber());

        MvcResult csvRes = mockMvc.perform(get("/api/v1/officer/export/csv")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
        byte[] bytes = csvRes.getResponse().getContentAsByteArray();
        assertEquals((byte) 0xEF, bytes[0]);
        assertEquals((byte) 0xBB, bytes[1]);
        assertEquals((byte) 0xBF, bytes[2]);
        assertTrue(new String(bytes, 3, bytes.length - 3).startsWith("Application No,"));
    }

    @Test @Order(29)
    void tc29_aiAssistantAndCompletenessChecker() throws Exception {
        // Public AI Assistant query
        mockMvc.perform(post("/api/v1/assistant/ask")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "question", "Check eligibility with 88% and 92% for OBC"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reply").value(org.hamcrest.Matchers.containsString("BT-CSE")))
            .andExpect(jsonPath("$.suggestions").isArray());

        // Applicant Completeness Checker
        mockMvc.perform(get("/api/v1/applicant/completeness")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.percentage").isNumber())
            .andExpect(jsonPath("$.total_count").value(7))
            .andExpect(jsonPath("$.items").isArray());
    }

    @Test @Order(30)
    void tc30_emailSummaryAndPdfOfferLetter() throws Exception {
        // Dispatch email completeness summary
        mockMvc.perform(post("/api/v1/applicant/notifications/email-summary")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.notif_id").isNumber())
            .andExpect(jsonPath("$.status").isString());

        // Download official PDF Admission Offer Letter for allotted/enrolled applicant
        MvcResult pdfRes = mockMvc.perform(get("/api/v1/applicant/offer-pdf")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "application/pdf"))
            .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertTrue(pdfBytes.length > 500);
        assertEquals("%PDF-1.4", new String(pdfBytes, 0, 8));
    }

    @Test @Order(31)
    void tc31_adminCourseAndSeatManagement() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/admin/programs")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "code", "BT-IT",
                    "title", "B.Tech Information Technology",
                    "degree_level", "UG - 4 Years",
                    "department", "Dept. of IT",
                    "duration_years", 4,
                    "total_intake", 60,
                    "min_cutoff_pct", 55,
                    "annual_fee", 68000
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.program.code").value("BT-IT"))
            .andReturn();

        assertNotNull(objectMapper.readTree(created.getResponse().getContentAsString()).get("program"));

        MvcResult cyclesRes = mockMvc.perform(get("/api/v1/admin/cycles")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode quotas = objectMapper.readTree(cyclesRes.getResponse().getContentAsString()).get("quotas");
        long lastQuotaId = quotas.get(quotas.size() - 1).get("quota_id").asLong();

        mockMvc.perform(put("/api/v1/admin/quotas/" + lastQuotaId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "allocated_seats", 12,
                    "cutoff_score", 62.5
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.allocated_seats").value(12));
    }

    @Test @Order(32)
    void tc32_applicationFeeTransactionHistoryAndReceiptPdf() throws Exception {
        MvcResult orderRes = mockMvc.perform(post("/api/v1/payments/application-fee/order")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.order.fee_type").value("APPLICATION_FEE"))
            .andExpect(jsonPath("$.order.amount").value(1000))
            .andReturn();
        JsonNode orderJson = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("order");
        String orderId = orderJson.get("gateway_order_id").asText();
        long payId = orderJson.get("pay_id").asLong();

        mockMvc.perform(post("/api/v1/payments/simulate-checkout")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("gateway_order_id", orderId))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.verified").value(true))
            .andExpect(jsonPath("$.fee_type").value("APPLICATION_FEE"))
            .andExpect(jsonPath("$.receipt_no").value(org.hamcrest.Matchers.startsWith("EDU-APP-RCPT-2027-")));

        mockMvc.perform(get("/api/v1/payments/history")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.application_fee_paid").value(true))
            .andExpect(jsonPath("$.admission_fee_paid").value(true))
            .andExpect(jsonPath("$.transactions.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));

        mockMvc.perform(get("/api/v1/officer/payments")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.transactions").isArray());

        MvcResult receiptRes = mockMvc.perform(get("/api/v1/payments/" + payId + "/receipt-pdf")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "application/pdf"))
            .andReturn();
        byte[] pdfBytes = receiptRes.getResponse().getContentAsByteArray();
        assertTrue(pdfBytes.length > 500);
        assertEquals("%PDF-1.4", new String(pdfBytes, 0, 8));
    }

    @Test @Order(33)
    void tc33_admissionScheduleAnnouncementsAndReminders() throws Exception {
        mockMvc.perform(get("/api/v1/schedule"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cycle.year_label").value("AY 2027-28"))
            .andExpect(jsonPath("$.milestones.length()").value(4))
            .andExpect(jsonPath("$.announcements.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)))
            .andExpect(jsonPath("$.reminders.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));

        mockMvc.perform(put("/api/v1/admin/schedule/dates")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "open_date", "2027-09-01",
                    "close_date", "2027-12-31",
                    "merit_publish_date", "2027-12-15",
                    "fee_cutoff_date", "2027-12-28"
                ))))
            .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/schedule/dates")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "open_date", "2027-09-01",
                    "close_date", "2027-12-31",
                    "merit_publish_date", "2027-12-15",
                    "fee_cutoff_date", "2027-12-28"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cycle.close_date").value("2027-12-31"));

        MvcResult createdAnn = mockMvc.perform(post("/api/v1/admin/announcements")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "title", "Final Verification Window Notice",
                    "message", "Upload pending category certificates before final cutoff.",
                    "priority", "HIGH",
                    "pinned", true,
                    "deadline_date", "2027-12-31"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.title").value("Final Verification Window Notice"))
            .andReturn();
        long annId = objectMapper.readTree(createdAnn.getResponse().getContentAsString())
            .get("announcement_id").asLong();

        mockMvc.perform(delete("/api/v1/admin/announcements/" + annId)
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));

        mockMvc.perform(post("/api/v1/schedule/reminders/send-me")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.sent").value(true))
            .andExpect(jsonPath("$.email").value("priya.nair2027@student.edu"));

        mockMvc.perform(post("/api/v1/admin/schedule/reminders/broadcast")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.recipients_notified").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
    }

    @Test @Order(34)
    void tc34_studentHelpdeskSupportTickets() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/helpdesk/tickets")
                .header("Authorization", "Bearer " + newApplicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "category", "PAYMENT",
                    "priority", "HIGH",
                    "subject", "Verify fee receipt reference",
                    "description", "Need confirmation on my tuition fee payment receipt."
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.ticket.ticket_no").value(org.hamcrest.Matchers.startsWith("TKT-2027-")))
            .andExpect(jsonPath("$.ticket.status").value("OPEN"))
            .andReturn();

        long ticketId = objectMapper.readTree(created.getResponse().getContentAsString())
            .get("ticket").get("ticket_id").asLong();

        mockMvc.perform(patch("/api/v1/helpdesk/tickets/" + ticketId + "/reply")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "status", "RESOLVED",
                    "admin_reply", "Your receipt has been verified in the financial ledger."
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ticket.status").value("RESOLVED"))
            .andExpect(jsonPath("$.ticket.admin_reply").value("Your receipt has been verified in the financial ledger."));

        mockMvc.perform(get("/api/v1/helpdesk/tickets")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.resolved").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
    }

    @Test @Order(35)
    void tc35_reportsPdfAndExcelExports() throws Exception {
        for (String type : new String[]{"COURSE_WISE", "STUDENT_ADMISSIONS", "MERIT_LIST"}) {
            mockMvc.perform(get("/api/v1/officer/reports?type=" + type)
                    .header("Authorization", "Bearer " + officerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.report_type").value(type))
                .andExpect(jsonPath("$.columns.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(8)));
        }

        MvcResult pdfRes = mockMvc.perform(get("/api/v1/officer/reports/export/pdf?type=COURSE_WISE")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "application/pdf"))
            .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertTrue(pdfBytes.length > 400);
        assertEquals("%PDF-1.4", new String(pdfBytes, 0, 8));

        MvcResult xlsxRes = mockMvc.perform(get("/api/v1/officer/reports/export/excel?type=MERIT_LIST")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andReturn();
        byte[] xlsxBytes = xlsxRes.getResponse().getContentAsByteArray();
        assertTrue(xlsxBytes.length > 400);
        assertEquals('P', (char) xlsxBytes[0]);
        assertEquals('K', (char) xlsxBytes[1]);
    }

    @Test @Order(36)
    void tc36_advancedApplicationSearchFilteringSorting() throws Exception {
        mockMvc.perform(get("/api/v1/officer/applications/search")
                .param("q", "Priya")
                .param("program_code", "BT-CSE")
                .param("sort_by", "merit_rank")
                .param("sort_dir", "asc")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
            .andExpect(jsonPath("$.filters.courses.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(6)));
    }

    @Test @Order(37)
    void tc37_qrAdmissionLetterVerificationAndEligibilityReasons() throws Exception {
        MvcResult dashRes = mockMvc.perform(get("/api/v1/applicant/dashboard")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isOk())
            .andReturn();
        String vCode = objectMapper.readTree(dashRes.getResponse().getContentAsString())
            .get("application").get("verification_code").asText();
        assertTrue(vCode.startsWith("EDU-VRF-"));

        mockMvc.perform(get("/api/v1/verify-letter").param("code", vCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.verified").value(true))
            .andExpect(jsonPath("$.signature_verified").value(true))
            .andExpect(jsonPath("$.candidate_name").value("Priya Nair"));

        mockMvc.perform(get("/api/v1/verify-letter").param("code", vCode.substring(0, vCode.length() - 4) + "0000"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.verified").value(false));

        mockMvc.perform(get("/api/v1/programs/eligibility")
                .param("xiiPct", "75")
                .param("qualification", "HSC_10_2")
                .param("subjects", "PCM"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.programs[0].min_qualification").exists())
            .andExpect(jsonPath("$.programs[0].subject_requirement").exists())
            .andExpect(jsonPath("$.programs[0].eligibility_reasons.length()").value(3));
    }

    @Test @Order(38)
    void tc38_waitingListMaintenanceAutoSeatsAndNotifications() throws Exception {
        mockMvc.perform(get("/api/v1/officer/waitlist")
                .header("Authorization", "Bearer " + newApplicantToken))
            .andExpect(status().isForbidden());

        registerVerifySubmit("wltest@student.edu", "Waitlist Candidate", "2008-05-12", 95.0, 92.0);
        Application wlApp = appRepo.searchApplications("wltest@student.edu").get(0);
        wlApp.setStatus(Enums.AppStatusEnum.WAITLISTED);
        wlApp.setCompositeScore(93.2);
        wlApp.setMeritRank(10);
        appRepo.save(wlApp);

        Program mechProg = programRepo.findAllByOrderByProgramIdAsc().stream()
            .filter(p -> "BT-MECH".equals(p.getCode()))
            .findFirst().orElseThrow();
        ProgramQuota mechQuota = quotaRepo
            .findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
                mechProg.getProgramId(), wlApp.getCycle().getCycleId(), Enums.CategoryEnum.UNRESERVED
            ).orElseThrow();
        int filledBefore = mechQuota.getFilledSeats();

        SeatAllocation wl = new SeatAllocation();
        wl.setApplication(wlApp);
        wl.setProgram(mechProg);
        wl.setQuota(mechQuota);
        wl.setRoundNo(1);
        wl.setStatus(Enums.AllocStatusEnum.WAITLISTED);
        wl.setWaitlistNo(1);
        allocRepo.save(wl);

        mockMvc.perform(get("/api/v1/officer/waitlist")
                .param("program_code", "BT-MECH")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.total_waitlisted").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
            .andExpect(jsonPath("$.waitlist[0].eligible_now").value(true));

        mockMvc.perform(post("/api/v1/officer/waitlist/notify-eligible")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.notified_eligible").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        mockMvc.perform(post("/api/v1/officer/waitlist/auto-allocate")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.promoted_count").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
            .andExpect(jsonPath("$.notified_count").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        ProgramQuota mechAfter = quotaRepo.findById(mechQuota.getQuotaId()).orElseThrow();
        assertEquals(filledBefore + 1, mechAfter.getFilledSeats());

        Application promotedApp = appRepo.findById(wlApp.getAppId()).orElseThrow();
        assertEquals(Enums.AppStatusEnum.SEAT_ALLOTTED, promotedApp.getStatus());
    }

    @Test
    @Order(39)
    void tc39_manualCycleYearAndDatesAdminOnly() throws Exception {
        MvcResult schedRes = mockMvc.perform(get("/api/v1/schedule"))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode origCycle = objectMapper.readTree(schedRes.getResponse().getContentAsString()).get("cycle");
        long cycleId = origCycle.get("cycle_id").asLong();
        String originalYear = origCycle.get("year_label").asText();
        String originalOpen = origCycle.get("open_date").asText();
        String originalClose = origCycle.get("close_date").asText();
        String originalMerit = origCycle.get("merit_publish_date").asText();
        String originalFee = origCycle.get("fee_cutoff_date").asText();

        // Students CANNOT manually edit admission year or dates through either endpoint
        mockMvc.perform(put("/api/v1/admin/schedule/dates")
                .header("Authorization", "Bearer " + applicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "year_label", "AY 2099-00",
                    "open_date", "2028-01-10",
                    "close_date", "2028-04-30",
                    "merit_publish_date", "2028-05-10",
                    "fee_cutoff_date", "2028-05-25"
                ))))
            .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/cycles/" + cycleId)
                .header("Authorization", "Bearer " + applicantToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "year_label", "AY 2099-00",
                    "open_date", "2028-01-10",
                    "close_date", "2028-04-30"
                ))))
            .andExpect(status().isForbidden());

        // Super Admin can manually update year_label + dates
        mockMvc.perform(put("/api/v1/admin/cycles/" + cycleId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "year_label", "AY 2028-29",
                    "open_date", "2028-02-01",
                    "merit_publish_date", "2028-05-15",
                    "fee_cutoff_date", "2028-05-30",
                    "close_date", "2028-06-15"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cycle.year_label").value("AY 2028-29"))
            .andExpect(jsonPath("$.cycle.open_date").value("2028-02-01"));

        // Admission Officer can manually update year_label + dates on /schedule/dates
        mockMvc.perform(put("/api/v1/admin/schedule/dates")
                .header("Authorization", "Bearer " + officerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "year_label", originalYear,
                    "open_date", originalOpen,
                    "merit_publish_date", originalMerit,
                    "fee_cutoff_date", originalFee,
                    "close_date", originalClose
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cycle.year_label").value(originalYear))
            .andExpect(jsonPath("$.cycle.open_date").value(originalOpen));
    }

    @Test
    @Order(40)
    void tc40_publicContactToSuperAdminInbox() throws Exception {
        // Invalid public payload rejected with 400
        mockMvc.perform(post("/api/v1/public/contact")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "full_name", "R",
                    "email", "bad-email",
                    "subject", "Hi",
                    "message", "Short"
                ))))
            .andExpect(status().isBadRequest());

        // Public visitor (no Authorization header) submits contact inquiry cleanly
        MvcResult submitted = mockMvc.perform(post("/api/v1/public/contact")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "full_name", "Ananya Das",
                    "email", "ananya.das@example.com",
                    "phone", "+91 9876543210",
                    "subject", "B.Tech Eligibility & Fee Query",
                    "message", "Could you confirm the tuition schedule for B.Tech CSE 2027-28?"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.contact.reference_no").value(org.hamcrest.Matchers.startsWith("CNT-2027-")))
            .andExpect(jsonPath("$.contact.status").value("NEW"))
            .andReturn();
        long contactId = objectMapper.readTree(submitted.getResponse().getContentAsString())
            .get("contact").get("contact_id").asLong();

        // Only SUPER_ADMIN can view / manage public contact messages
        mockMvc.perform(get("/api/v1/admin/contacts")
                .header("Authorization", "Bearer " + applicantToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/contacts")
                .header("Authorization", "Bearer " + verifierToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/contacts")
                .header("Authorization", "Bearer " + officerToken))
            .andExpect(status().isForbidden());

        // Super Admin sees all public contact messages
        mockMvc.perform(get("/api/v1/admin/contacts")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.total").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
            .andExpect(jsonPath("$.messages[0].full_name").value("Ananya Das"))
            .andExpect(jsonPath("$.messages[0].subject").value("B.Tech Eligibility & Fee Query"));

        // Super Admin marks reviewed & adds note
        mockMvc.perform(patch("/api/v1/admin/contacts/" + contactId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "status", "REPLIED",
                    "admin_notes", "Sent fee brochure via institutional email."
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.contact.status").value("REPLIED"))
            .andExpect(jsonPath("$.contact.admin_notes").value("Sent fee brochure via institutional email."));

        // Super Admin can delete inquiry
        mockMvc.perform(delete("/api/v1/admin/contacts/" + contactId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));
    }

    private JsonNode findAppInQueue(JsonNode queue, long appId) {
        for (JsonNode n : queue) {
            if (n.get("app_id").asLong() == appId) return n;
        }
        throw new AssertionError("App not found in verifier queue: " + appId);
    }

    private String registerVerifySubmit(String email, String name, String dob, double xii, double ent) throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", email, "password", "Password@1", "full_name", name, "dob", dob
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String otp = objectMapper.readTree(reg.getResponse().getContentAsString()).get("otp_preview").asText();
        MvcResult ver = mockMvc.perform(post("/api/v1/auth/verify-otp")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "otp", otp))))
            .andExpect(status().isOk())
            .andReturn();
        String tok = objectMapper.readTree(ver.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(post("/api/v1/applications")
                .header("Authorization", "Bearer " + tok)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "action", "SUBMIT",
                    "board_x_pct", 90,
                    "board_xii_pct", xii,
                    "board_xii_core_pct", xii,
                    "entrance_pct", ent,
                    "pref1_prog_id", 2,
                    "declaration_accepted", true
                ))))
            .andExpect(status().isCreated());
        return tok;
    }
}
