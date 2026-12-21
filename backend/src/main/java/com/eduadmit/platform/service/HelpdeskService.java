package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.Enums;
import com.eduadmit.platform.domain.SupportTicket;
import com.eduadmit.platform.domain.User;
import com.eduadmit.platform.repository.SupportTicketRepository;
import com.eduadmit.platform.repository.UserRepository;
import com.eduadmit.platform.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class HelpdeskService {
    private static final Set<String> VALID_STATUSES = Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED");
    private static final Set<String> VALID_PRIORITIES = Set.of("LOW", "NORMAL", "HIGH", "URGENT");
    private static final Set<String> VALID_CATEGORIES = Set.of(
        "GENERAL", "DOCUMENTS", "ELIGIBILITY", "PAYMENT", "MERIT_ALLOTMENT", "TECHNICAL"
    );

    private final SupportTicketRepository ticketRepo;
    private final UserRepository userRepo;
    private final EmailNotificationService emailNotificationService;
    private final AuditService auditService;

    public HelpdeskService(
        SupportTicketRepository ticketRepo,
        UserRepository userRepo,
        EmailNotificationService emailNotificationService,
        AuditService auditService
    ) {
        this.ticketRepo = ticketRepo;
        this.userRepo = userRepo;
        this.emailNotificationService = emailNotificationService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listTickets(AuthPrincipal principal, String statusFilter) {
        boolean isStaff = principal.role() != Enums.RoleEnum.APPLICANT;
        List<SupportTicket> raw = isStaff
            ? ticketRepo.findAllByOrderByTicketIdDesc()
            : ticketRepo.findByUser_UserIdOrderByTicketIdDesc(principal.userId());

        String normFilter = statusFilter != null ? statusFilter.trim().toUpperCase(Locale.ROOT) : "";
        List<SupportTicket> filtered = normFilter.isBlank() || "ALL".equals(normFilter)
            ? raw
            : raw.stream().filter(t -> normFilter.equalsIgnoreCase(t.getStatus())).toList();

        long openCount = raw.stream().filter(t -> "OPEN".equals(t.getStatus())).count();
        long inProgressCount = raw.stream().filter(t -> "IN_PROGRESS".equals(t.getStatus())).count();
        long resolvedCount = raw.stream().filter(t -> "RESOLVED".equals(t.getStatus()) || "CLOSED".equals(t.getStatus())).count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", raw.size());
        summary.put("open", openCount);
        summary.put("in_progress", inProgressCount);
        summary.put("resolved", resolvedCount);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("tickets", filtered.stream().map(this::toMap).toList());
        out.put("summary", summary);
        return out;
    }

    @Transactional
    public Map<String, Object> createTicket(
        AuthPrincipal principal,
        String category,
        String subject,
        String description,
        String priority,
        String ipAddr
    ) {
        String cleanSubject = subject == null ? "" : neutralizeMarkup(subject.trim());
        String cleanDesc = description == null ? "" : neutralizeMarkup(description.trim());
        if (cleanSubject.length() < 4 || cleanDesc.length() < 8) {
            throw new IllegalArgumentException("Please enter a subject (min 4 chars) and query description (min 8 chars).");
        }

        User user = userRepo.findById(principal.userId())
            .orElseThrow(() -> new NoSuchElementException("User account not found."));

        String normCat = category == null ? "GENERAL" : category.trim().toUpperCase(Locale.ROOT);
        if (!VALID_CATEGORIES.contains(normCat)) normCat = "GENERAL";

        String normPri = priority == null ? "NORMAL" : priority.trim().toUpperCase(Locale.ROOT);
        if (!VALID_PRIORITIES.contains(normPri)) normPri = "NORMAL";

        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo("TKT-2027-" + (10000 + new Random().nextInt(89999)));
        ticket.setUser(user);
        ticket.setCategory(normCat);
        ticket.setSubject(cleanSubject);
        ticket.setDescription(cleanDesc);
        ticket.setPriority(normPri);
        ticket.setStatus("OPEN");
        ticket = ticketRepo.save(ticket);

        emailNotificationService.sendEmailNotification(
            user,
            "Support Ticket Raised - " + ticket.getTicketNo(),
            "Hello " + user.getFullName() + ", your support ticket " + ticket.getTicketNo()
                + " (" + ticket.getCategory() + ") has been registered. Our admission support team will respond shortly."
        );

        auditService.log(
            principal.userId(),
            principal.email(),
            principal.role().name(),
            "support_tickets",
            ticket.getTicketNo(),
            "SUPPORT_TICKET_CREATED",
            "Raised " + ticket.getPriority() + " support ticket [" + ticket.getCategory() + "]: " + cleanSubject,
            201,
            ipAddr
        );

        return toMap(ticket);
    }

    @Transactional
    public Map<String, Object> replyAndUpdateTicket(
        Long ticketId,
        String reply,
        String status,
        AuthPrincipal staff,
        String ipAddr
    ) {
        SupportTicket ticket = ticketRepo.findById(ticketId)
            .orElseThrow(() -> new NoSuchElementException("Support ticket not found."));

        String cleanReply = reply == null ? "" : neutralizeMarkup(reply.trim());
        String normStatus = status == null || status.isBlank()
            ? ticket.getStatus()
            : status.trim().toUpperCase(Locale.ROOT);
        if (!VALID_STATUSES.contains(normStatus)) {
            throw new IllegalArgumentException("Status must be OPEN, IN_PROGRESS, RESOLVED, or CLOSED.");
        }
        if (cleanReply.isBlank() && ("RESOLVED".equals(normStatus) || "CLOSED".equals(normStatus))) {
            throw new IllegalArgumentException("Please include an official resolution reply before resolving the ticket.");
        }

        if (!cleanReply.isBlank()) {
            ticket.setAdminReply(cleanReply);
        }
        ticket.setStatus(normStatus);
        ticket.setResolvedByEmail(staff.email());
        ticket.setUpdatedAt(Instant.now());
        if ("RESOLVED".equals(normStatus) || "CLOSED".equals(normStatus)) {
            ticket.setResolvedAt(Instant.now());
        }
        ticket = ticketRepo.save(ticket);

        emailNotificationService.sendEmailNotification(
            ticket.getUser(),
            "Update on Support Ticket " + ticket.getTicketNo() + " [" + normStatus + "]",
            "Your support ticket " + ticket.getTicketNo() + " status is now " + normStatus
                + (cleanReply.isBlank() ? "." : ". Staff reply: " + cleanReply)
        );

        auditService.log(
            staff.userId(),
            staff.email(),
            staff.role().name(),
            "support_tickets",
            ticket.getTicketNo(),
            "SUPPORT_TICKET_UPDATED",
            "Updated ticket " + ticket.getTicketNo() + " -> " + normStatus,
            200,
            ipAddr
        );

        return toMap(ticket);
    }

    private String neutralizeMarkup(String text) {
        return text.replace("<", "&lt;").replace(">", "&gt;");
    }

    private Map<String, Object> toMap(SupportTicket t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ticket_id", t.getTicketId());
        m.put("ticket_no", t.getTicketNo());
        m.put("student_name", t.getUser().getFullName());
        m.put("student_email", t.getUser().getEmail());
        m.put("category", t.getCategory());
        m.put("subject", t.getSubject());
        m.put("description", t.getDescription());
        m.put("priority", t.getPriority());
        m.put("status", t.getStatus());
        m.put("admin_reply", t.getAdminReply());
        m.put("resolved_by_email", t.getResolvedByEmail());
        m.put("resolved_at", t.getResolvedAt() != null ? t.getResolvedAt().toString() : null);
        m.put("created_at", t.getCreatedAt().toString());
        m.put("updated_at", t.getUpdatedAt().toString());
        return m;
    }
}
