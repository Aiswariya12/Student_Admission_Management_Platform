package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.ContactMessage;
import com.eduadmit.platform.repository.ContactMessageRepository;
import com.eduadmit.platform.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class ContactService {
    private static final Set<String> VALID_STATUSES = Set.of("NEW", "REVIEWED", "REPLIED");

    private final ContactMessageRepository contactRepo;
    private final AuditService auditService;

    public ContactService(ContactMessageRepository contactRepo, AuditService auditService) {
        this.contactRepo = contactRepo;
        this.auditService = auditService;
    }

    @Transactional
    public Map<String, Object> submitPublicMessage(
        String fullName,
        String email,
        String phone,
        String subject,
        String message,
        String ipAddr
    ) {
        String cleanName = fullName == null ? "" : neutralizeMarkup(fullName.trim());
        String cleanEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        String cleanPhone = phone == null ? "" : neutralizeMarkup(phone.trim());
        String cleanSubject = subject == null ? "" : neutralizeMarkup(subject.trim());
        String cleanMessage = message == null ? "" : neutralizeMarkup(message.trim());

        if (cleanName.length() < 2 || cleanName.length() > 150) {
            throw new IllegalArgumentException("Full name must be between 2 and 150 characters.");
        }
        if (!cleanEmail.matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }
        if (!cleanPhone.isBlank()) {
            String digits = cleanPhone.replaceAll("\\D", "");
            if (digits.length() < 10 || digits.length() > 13) {
                throw new IllegalArgumentException("Enter a valid 10-digit phone number (optional country code).");
            }
        }
        if (cleanSubject.length() < 3 || cleanSubject.length() > 200) {
            throw new IllegalArgumentException("Subject must be between 3 and 200 characters.");
        }
        if (cleanMessage.length() < 10) {
            throw new IllegalArgumentException("Message must be at least 10 characters.");
        }

        String refNo;
        do {
            refNo = "CNT-2027-" + ThreadLocalRandom.current().nextInt(10000, 99999);
        } while (contactRepo.existsByReferenceNo(refNo));

        ContactMessage entry = new ContactMessage();
        entry.setReferenceNo(refNo);
        entry.setFullName(cleanName);
        entry.setEmail(cleanEmail);
        entry.setPhone(cleanPhone.isBlank() ? null : cleanPhone);
        entry.setSubject(cleanSubject);
        entry.setMessage(cleanMessage);
        entry.setStatus("NEW");
        entry = contactRepo.save(entry);

        auditService.log(
            null,
            cleanEmail,
            "PUBLIC",
            "contact_messages",
            refNo,
            "PUBLIC_CONTACT_SUBMITTED",
            "Public contact inquiry received from " + cleanName + ": " + cleanSubject,
            201,
            ipAddr
        );

        return toMap(entry);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listAllForAdmin(String statusFilter) {
        List<ContactMessage> all = contactRepo.findAllByOrderByContactIdDesc();
        String normFilter = statusFilter != null ? statusFilter.trim().toUpperCase(Locale.ROOT) : "";

        List<ContactMessage> filtered = (normFilter.isBlank() || "ALL".equals(normFilter))
            ? all
            : all.stream().filter(m -> normFilter.equalsIgnoreCase(m.getStatus())).toList();

        long newCount = all.stream().filter(m -> "NEW".equalsIgnoreCase(m.getStatus())).count();
        long reviewedCount = all.stream().filter(m -> "REVIEWED".equalsIgnoreCase(m.getStatus())).count();
        long repliedCount = all.stream().filter(m -> "REPLIED".equalsIgnoreCase(m.getStatus())).count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", all.size());
        summary.put("unread_new", newCount);
        summary.put("reviewed", reviewedCount);
        summary.put("replied", repliedCount);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("messages", filtered.stream().map(this::toMap).toList());
        out.put("summary", summary);
        return out;
    }

    @Transactional
    public Map<String, Object> updateInquiry(
        Long contactId,
        String status,
        String adminNotes,
        AuthPrincipal admin,
        String ipAddr
    ) {
        ContactMessage existing = contactRepo.findById(contactId)
            .orElseThrow(() -> new NoSuchElementException("Contact inquiry not found: " + contactId));

        String normStatus = (status == null || status.isBlank())
            ? existing.getStatus()
            : status.trim().toUpperCase(Locale.ROOT);
        if (!VALID_STATUSES.contains(normStatus)) {
            throw new IllegalArgumentException("Status must be NEW, REVIEWED, or REPLIED.");
        }

        if (adminNotes != null) {
            String cleanNotes = neutralizeMarkup(adminNotes.trim());
            existing.setAdminNotes(cleanNotes.isBlank() ? null : cleanNotes);
        }
        existing.setStatus(normStatus);
        existing.setReviewedByEmail(admin.email());
        existing.setReviewedAt(Instant.now());
        existing.setUpdatedAt(Instant.now());
        existing = contactRepo.save(existing);

        auditService.log(
            admin.userId(),
            admin.email(),
            admin.role().name(),
            "contact_messages",
            existing.getReferenceNo(),
            "CONTACT_MESSAGE_UPDATED",
            "Super Admin updated inquiry " + existing.getReferenceNo() + " -> " + normStatus,
            200,
            ipAddr
        );

        return toMap(existing);
    }

    @Transactional
    public void deleteInquiry(Long contactId, AuthPrincipal admin, String ipAddr) {
        ContactMessage existing = contactRepo.findById(contactId)
            .orElseThrow(() -> new NoSuchElementException("Contact inquiry not found: " + contactId));
        String refNo = existing.getReferenceNo();
        contactRepo.delete(existing);

        auditService.log(
            admin.userId(),
            admin.email(),
            admin.role().name(),
            "contact_messages",
            refNo,
            "CONTACT_MESSAGE_DELETED",
            "Super Admin deleted contact inquiry " + refNo,
            200,
            ipAddr
        );
    }

    private String neutralizeMarkup(String text) {
        return text.replace("<", "&lt;").replace(">", "&gt;");
    }

    private Map<String, Object> toMap(ContactMessage c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("contact_id", c.getContactId());
        m.put("reference_no", c.getReferenceNo());
        m.put("full_name", c.getFullName());
        m.put("email", c.getEmail());
        m.put("phone", c.getPhone());
        m.put("subject", c.getSubject());
        m.put("message", c.getMessage());
        m.put("status", c.getStatus());
        m.put("admin_notes", c.getAdminNotes());
        m.put("reviewed_by_email", c.getReviewedByEmail());
        m.put("reviewed_at", c.getReviewedAt() != null ? c.getReviewedAt().toString() : null);
        m.put("created_at", c.getCreatedAt().toString());
        m.put("updated_at", c.getUpdatedAt().toString());
        return m;
    }
}
