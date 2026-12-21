package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.*;
import com.eduadmit.platform.repository.*;
import com.eduadmit.platform.security.SecurityUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class PaymentWebhookService {
    private final FeePaymentRepository paymentRepo;
    private final SeatAllocationRepository allocRepo;
    private final ApplicationRepository appRepo;
    private final EmailNotificationService emailNotificationService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final String webhookSecret;

    public PaymentWebhookService(
        FeePaymentRepository paymentRepo,
        SeatAllocationRepository allocRepo,
        ApplicationRepository appRepo,
        EmailNotificationService emailNotificationService,
        AuditService auditService,
        ObjectMapper objectMapper,
        @Value("${eduadmit.razorpay.webhook-secret}") String webhookSecret
    ) {
        this.paymentRepo = paymentRepo;
        this.allocRepo = allocRepo;
        this.appRepo = appRepo;
        this.emailNotificationService = emailNotificationService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
        this.webhookSecret = webhookSecret;
    }

    public String getWebhookSecret() {
        return webhookSecret;
    }

    @Transactional
    public WebhookOutcome processRazorpayWebhook(String rawBody, String signatureHeader, String ipAddr) {
        if (!SecurityUtils.verifyRazorpayHmac(rawBody, signatureHeader, webhookSecret)) {
            auditService.log(
                null, "razorpay-webhook", "GATEWAY", "fee_payments", "WEBHOOK_AUTH",
                "WEBHOOK_HMAC_MISMATCH",
                "Rejected Razorpay webhook callback due to invalid X-Razorpay-Signature HMAC-SHA256.",
                400, ipAddr
            );
            return new WebhookOutcome(400, Map.of("error", "Invalid X-Razorpay-Signature HMAC-SHA256 digest."));
        }

        String orderId;
        String gatewayPaymentId;
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            JsonNode entity = root.path("payload").path("payment").path("entity");
            orderId = entity.path("order_id").asText(null);
            gatewayPaymentId = entity.path("id").asText("pay_" + System.currentTimeMillis());
        } catch (Exception e) {
            return new WebhookOutcome(400, Map.of("error", "Malformed webhook JSON payload."));
        }

        if (orderId == null || orderId.isBlank()) {
            return new WebhookOutcome(400, Map.of("error", "Missing order_id in webhook payload."));
        }

        FeePayment feeRow = paymentRepo.findByGatewayOrderId(orderId).orElse(null);
        if (feeRow == null) {
            return new WebhookOutcome(404, Map.of("error", "Matching gateway_order_id not found."));
        }

        if (feeRow.getStatus() == Enums.PayStatusEnum.VERIFIED) {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("idempotent", true);
            body.put("message", "Payment already verified; duplicate webhook safely ignored.");
            body.put("receipt_no", feeRow.getReceiptNo());
            return new WebhookOutcome(200, body);
        }

        boolean isApplicationFee = feeRow.getFeeType() == Enums.FeeTypeEnum.APPLICATION_FEE || feeRow.getAllocation() == null;
        String receiptNo = isApplicationFee
            ? String.format("EDU-APP-RCPT-2027-%04d", feeRow.getPayId())
            : String.format("EDU-RCPT-2027-%04d", feeRow.getPayId());
        feeRow.setStatus(Enums.PayStatusEnum.VERIFIED);
        feeRow.setGatewayPaymentId(gatewayPaymentId);
        feeRow.setReceiptNo(receiptNo);
        feeRow.setPaidAt(Instant.now());
        paymentRepo.save(feeRow);

        Application app = feeRow.getApplication();
        if (!isApplicationFee && feeRow.getAllocation() != null) {
            SeatAllocation alloc = feeRow.getAllocation();
            alloc.setStatus(Enums.AllocStatusEnum.CONFIRMED);
            allocRepo.save(alloc);

            app.setStatus(Enums.AppStatusEnum.ENROLLED);
            app.setUpdatedAt(Instant.now());
            appRepo.save(app);
        }

        User studentUser = app.getApplicant().getUser();
        String subject = isApplicationFee
            ? "Application Fee Receipt Issued — " + receiptNo
            : "Enrollment Confirmed — Receipt " + receiptNo;
        String mailMsg = isApplicationFee
            ? "Application processing fee of INR " + feeRow.getAmount() + " verified for " + app.getApplicationNo()
                + ". Automatic Payment Receipt " + receiptNo + " is ready to download."
            : "Tuition payment of INR " + feeRow.getAmount() + " verified for " + app.getApplicationNo()
                + ". Download your Provisional Offer Letter, Automatic Receipt & QR Digital Student ID.";
        emailNotificationService.sendEmailNotification(studentUser, subject, mailMsg);

        auditService.log(
            studentUser.getUserId(),
            app.getApplicant().getFullName(),
            "APPLICANT",
            "fee_payments",
            receiptNo,
            "PAYMENT_WEBHOOK_VERIFIED",
            "HMAC-SHA256 verified order " + orderId + " (" + gatewayPaymentId + ", " + feeRow.getFeeType().name() + ").",
            200,
            ipAddr
        );

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("verified", true);
        body.put("fee_type", feeRow.getFeeType().name());
        body.put("receipt_no", receiptNo);
        body.put("gateway_payment_id", gatewayPaymentId);
        body.put("application_status", app.getStatus().name());
        return new WebhookOutcome(200, body);
    }

    public record WebhookOutcome(int status, Map<String, Object> body) {}
}
