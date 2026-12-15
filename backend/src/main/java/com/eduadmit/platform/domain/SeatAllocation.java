package com.eduadmit.platform.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "seat_allocations")
public class SeatAllocation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "alloc_id")
    private Long allocId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "app_id", nullable = false)
    private Application application;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "quota_id", nullable = false)
    private ProgramQuota quota;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "program_id", nullable = false)
    private Program program;

    @Column(name = "round_no", nullable = false)
    private int roundNo = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Enums.AllocStatusEnum status;

    @Column(name = "waitlist_no")
    private Integer waitlistNo;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public Long getAllocId() { return allocId; }
    public void setAllocId(Long allocId) { this.allocId = allocId; }
    public Application getApplication() { return application; }
    public void setApplication(Application application) { this.application = application; }
    public ProgramQuota getQuota() { return quota; }
    public void setQuota(ProgramQuota quota) { this.quota = quota; }
    public Program getProgram() { return program; }
    public void setProgram(Program program) { this.program = program; }
    public int getRoundNo() { return roundNo; }
    public void setRoundNo(int roundNo) { this.roundNo = roundNo; }
    public Enums.AllocStatusEnum getStatus() { return status; }
    public void setStatus(Enums.AllocStatusEnum status) { this.status = status; }
    public Integer getWaitlistNo() { return waitlistNo; }
    public void setWaitlistNo(Integer waitlistNo) { this.waitlistNo = waitlistNo; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
