package com.eduadmit.platform.controller;

import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.HelpdeskService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/v1/helpdesk")
public class HelpdeskController {
    private final HelpdeskService helpdeskService;

    public HelpdeskController(HelpdeskService helpdeskService) {
        this.helpdeskService = helpdeskService;
    }

    @GetMapping("/tickets")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> listTickets(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestParam(required = false) String status
    ) {
        return ResponseEntity.ok(helpdeskService.listTickets(principal, status));
    }

    @PostMapping("/tickets")
    @PreAuthorize("hasRole('APPLICANT')")
    public ResponseEntity<?> createTicket(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        try {
            String category = body.get("category") != null ? String.valueOf(body.get("category")) : "GENERAL";
            String subject = body.get("subject") != null ? String.valueOf(body.get("subject")) : null;
            String description = body.get("description") != null ? String.valueOf(body.get("description")) : null;
            String priority = body.get("priority") != null ? String.valueOf(body.get("priority")) : "NORMAL";
            Map<String, Object> ticket = helpdeskService.createTicket(
                principal, category, subject, description, priority, SecurityUtils.getClientIp(req)
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("ticket", ticket));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PatchMapping("/tickets/{ticketId}/reply")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','ADMISSION_OFFICER','DOC_VERIFIER')")
    public ResponseEntity<?> replyTicket(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long ticketId,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        try {
            String reply = body.get("admin_reply") != null ? String.valueOf(body.get("admin_reply")) : null;
            String status = body.get("status") != null ? String.valueOf(body.get("status")) : "IN_PROGRESS";
            Map<String, Object> ticket = helpdeskService.replyAndUpdateTicket(
                ticketId, reply, status, principal, SecurityUtils.getClientIp(req)
            );
            return ResponseEntity.ok(Map.of("ticket", ticket));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }
}
