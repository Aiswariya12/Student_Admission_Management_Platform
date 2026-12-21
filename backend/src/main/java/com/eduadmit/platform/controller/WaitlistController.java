package com.eduadmit.platform.controller;

import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.security.SecurityUtils;
import com.eduadmit.platform.service.WaitlistService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/v1/officer/waitlist")
public class WaitlistController {
    private final WaitlistService waitlistService;

    public WaitlistController(WaitlistService waitlistService) {
        this.waitlistService = waitlistService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<Map<String, Object>> overview(
        @RequestParam(required = false) String program_code
    ) {
        return ResponseEntity.ok(waitlistService.getWaitlistOverview(program_code));
    }

    @PostMapping("/auto-allocate")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<Map<String, Object>> autoAllocateVacantSeats(
        @AuthenticationPrincipal AuthPrincipal principal,
        HttpServletRequest req
    ) {
        return ResponseEntity.ok(waitlistService.autoSyncWaitlistAndSeats(
            principal, SecurityUtils.getClientIp(req)
        ));
    }

    @PostMapping("/{allocId}/promote")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<?> promoteSingle(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PathVariable Long allocId,
        HttpServletRequest req
    ) {
        try {
            return ResponseEntity.ok(waitlistService.promoteSingleCandidate(
                allocId, principal, SecurityUtils.getClientIp(req)
            ));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/notify-eligible")
    @PreAuthorize("hasAnyRole('ADMISSION_OFFICER','SUPER_ADMIN')")
    public ResponseEntity<Map<String, Object>> notifyEligible(
        @AuthenticationPrincipal AuthPrincipal principal,
        HttpServletRequest req
    ) {
        return ResponseEntity.ok(waitlistService.notifyEligibleWaitlistedCandidates(
            principal, SecurityUtils.getClientIp(req)
        ));
    }
}
