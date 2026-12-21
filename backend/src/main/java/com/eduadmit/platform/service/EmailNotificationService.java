package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.Enums;
import com.eduadmit.platform.domain.NotificationRecord;
import com.eduadmit.platform.domain.User;
import com.eduadmit.platform.repository.NotificationRecordRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

@Service
public class EmailNotificationService {
    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    private final NotificationRecordRepository notifRepo;
    private final ObjectMapper objectMapper;
    private final String mailWebhookUrl;
    private final String mailApiKey;

    public EmailNotificationService(
        NotificationRecordRepository notifRepo,
        ObjectMapper objectMapper,
        @Value("${eduadmit.mail.webhook-url:}") String mailWebhookUrl,
        @Value("${eduadmit.mail.api-key:}") String mailApiKey
    ) {
        this.notifRepo = notifRepo;
        this.objectMapper = objectMapper;
        this.mailWebhookUrl = mailWebhookUrl != null ? mailWebhookUrl.trim() : "";
        this.mailApiKey = mailApiKey != null ? mailApiKey.trim() : "";
    }

    public NotificationRecord sendEmailNotification(User user, String subject, String message) {
        String deliveryStatus = "SENT";
        if (!mailWebhookUrl.isBlank()) {
            try {
                HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(5))
                    .build();
                String payload = objectMapper.writeValueAsString(Map.of(
                    "to", user.getEmail(),
                    "name", user.getFullName(),
                    "subject", subject,
                    "text", message
                ));
                HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(mailWebhookUrl))
                    .timeout(Duration.ofSeconds(5))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload));
                if (!mailApiKey.isBlank()) {
                    reqBuilder.header("Authorization", "Bearer " + mailApiKey);
                }
                HttpResponse<String> response = client.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
                deliveryStatus = (response.statusCode() >= 200 && response.statusCode() < 300)
                    ? "DISPATCHED"
                    : "QUEUED";
            } catch (Exception ex) {
                log.warn("Optional external email webhook failed for {}: {}", user.getEmail(), ex.getMessage());
                deliveryStatus = "SENT";
            }
        } else {
            log.info("[EMAIL NOTIFICATION] To={} | Subject={} | Body={}", user.getEmail(), subject, message);
        }

        NotificationRecord record = new NotificationRecord();
        record.setUser(user);
        record.setChannel(Enums.NotificationChannel.EMAIL);
        record.setSubject(subject);
        record.setMessage(message);
        record.setStatus(deliveryStatus);
        return notifRepo.save(record);
    }
}
