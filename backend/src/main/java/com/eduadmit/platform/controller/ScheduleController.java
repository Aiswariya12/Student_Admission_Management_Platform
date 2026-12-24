package com.eduadmit.platform.controller;

import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.ScheduleService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
public class ScheduleController {
    private final ScheduleService scheduleService;

    public ScheduleController(ScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @GetMapping("/api/v1/schedule")
    public ResponseEntity<Map<String, Object>> getSchedule(
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(scheduleService.getScheduleOverview(principal));
    }

    @PutMapping("/api/v1/admin/schedule/dates")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','ADMISSION_OFFICER')")
    public ResponseEntity<?> updateScheduleDates(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        try {
            String yearLabel = body.containsKey("year_label") && body.get("year_label") != null
                ? String.valueOf(body.get("year_label"))
                : null;
            LocalDate openDate = parseDate(body.get("open_date"));
            LocalDate closeDate = parseDate(body.get("close_date"));
            LocalDate meritPublishDate = parseDate(body.get("merit_publish_date"));
            LocalDate feeCutoffDate = parseDate(body.get("fee_cutoff_date"));
            return ResponseEntity.ok(scheduleService.updateCycleDates(
                yearLabel, openDate, closeDate, meritPublishDate, feeCutoffDate, principal, SecurityUtils.getClientIp(req)
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/admin/announcements")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','ADMISSION_OFFICER')")
    public ResponseEntity<?> createAnnouncement(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        try {
            String title = body.get("title") != null ? String.valueOf(body.get("title")) : null;
            String message = body.get("message") != null ? String.valueOf(body.get("message")) : null;
            String priority = body.get("priority") != null ? String.valueOf(body.get("priority")) : "IMPORTANT";
            boolean pinned = Boolean.parseBoolean(String.valueOf(body.getOrDefault("pinned", false)));
            LocalDate deadlineDate = parseDate(body.get("deadline_date"));
            return ResponseEntity.status(HttpStatus.CREATED).body(scheduleService.createAnnouncement(
                title, message, priority, pinned, deadlineDate, principal, SecurityUtils.getClientIp(req)
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @DeleteMapping("/api/v1/admin/announcements/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','ADMISSION_OFFICER')")
    public ResponseEntity<?> deleteAnnouncement(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long id,
        HttpServletRequest req
    ) {
        try {
            scheduleService.deleteAnnouncement(id, principal, SecurityUtils.getClientIp(req));
            return ResponseEntity.ok(Map.of("deleted", true, "announcement_id", id));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/schedule/reminders/send-me")
    @PreAuthorize("hasRole('APPLICANT')")
    public ResponseEntity<Map<String, Object>> sendMyDeadlineReminder(
        @AuthenticationPrincipal AuthPrincipal principal,
        HttpServletRequest req
    ) {
        return ResponseEntity.ok(scheduleService.sendPersonalDeadlineReminder(
            principal, SecurityUtils.getClientIp(req)
        ));
    }

    @PostMapping("/api/v1/admin/schedule/reminders/broadcast")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','ADMISSION_OFFICER')")
    public ResponseEntity<Map<String, Object>> broadcastReminders(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody(required = false) Map<String, Object> body,
        HttpServletRequest req
    ) {
        String subject = body != null && body.get("subject") != null ? String.valueOf(body.get("subject")) : null;
        String message = body != null && body.get("message") != null ? String.valueOf(body.get("message")) : null;
        return ResponseEntity.ok(scheduleService.broadcastDeadlineReminders(
            subject, message, principal, SecurityUtils.getClientIp(req)
        ));
    }

    private LocalDate parseDate(Object raw) {
        if (raw == null) return null;
        String s = String.valueOf(raw).trim();
        if (s.isBlank() || "null".equalsIgnoreCase(s)) return null;
        try {
            return LocalDate.parse(s);
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("Invalid date format '" + s + "'. Expected YYYY-MM-DD.");
        }
    }
}
