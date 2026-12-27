package com.eduadmit.platform.controller;

import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.ContactService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/v1")
public class ContactController {
    private final ContactService contactService;

    public ContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @PostMapping("/public/contact")
    public ResponseEntity<?> submitPublicInquiry(
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        try {
            String fullName = body.get("full_name") != null ? String.valueOf(body.get("full_name")) : null;
            String email = body.get("email") != null ? String.valueOf(body.get("email")) : null;
            String phone = body.get("phone") != null ? String.valueOf(body.get("phone")) : null;
            String subject = body.get("subject") != null ? String.valueOf(body.get("subject")) : null;
            String message = body.get("message") != null ? String.valueOf(body.get("message")) : null;
            Map<String, Object> saved = contactService.submitPublicMessage(
                fullName, email, phone, subject, message, SecurityUtils.getClientIp(req)
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Your inquiry has been sent to the Super Admin desk.",
                "contact", saved
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/admin/contacts")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<Map<String, Object>> listContactsForSuperAdmin(
        @RequestParam(required = false) String status
    ) {
        return ResponseEntity.ok(contactService.listAllForAdmin(status));
    }

    @PatchMapping("/admin/contacts/{contactId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<?> updateContactStatus(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long contactId,
        @RequestBody Map<String, Object> body,
        HttpServletRequest req
    ) {
        try {
            String status = body.get("status") != null ? String.valueOf(body.get("status")) : null;
            String adminNotes = body.get("admin_notes") != null ? String.valueOf(body.get("admin_notes")) : null;
            Map<String, Object> updated = contactService.updateInquiry(
                contactId, status, adminNotes, principal, SecurityUtils.getClientIp(req)
            );
            return ResponseEntity.ok(Map.of("contact", updated));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @DeleteMapping("/admin/contacts/{contactId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<?> deleteContact(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long contactId,
        HttpServletRequest req
    ) {
        try {
            contactService.deleteInquiry(contactId, principal, SecurityUtils.getClientIp(req));
            return ResponseEntity.ok(Map.of("deleted", true, "contact_id", contactId));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }
}
