package com.eduadmit.platform.domain;

import jakarta.persistence.*;

@Entity
@Table(
    name = "program_quotas",
    uniqueConstraints = @UniqueConstraint(columnNames = {"program_id", "cycle_id", "category"})
)
public class ProgramQuota {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "quota_id")
    private Long quotaId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "program_id", nullable = false)
    private Program program;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cycle_id", nullable = false)
    private AcademicCycle cycle;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Enums.CategoryEnum category;

    @Column(name = "allocated_seats", nullable = false)
    private int allocatedSeats;

    @Column(name = "filled_seats", nullable = false)
    private int filledSeats = 0;

    @Column(name = "cutoff_score", nullable = false)
    private double cutoffScore = 0.0;

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    public int getVacantSeats() {
        return Math.max(0, allocatedSeats - filledSeats);
    }

    public Long getQuotaId() { return quotaId; }
    public void setQuotaId(Long quotaId) { this.quotaId = quotaId; }
    public Program getProgram() { return program; }
    public void setProgram(Program program) { this.program = program; }
    public AcademicCycle getCycle() { return cycle; }
    public void setCycle(AcademicCycle cycle) { this.cycle = cycle; }
    public Enums.CategoryEnum getCategory() { return category; }
    public void setCategory(Enums.CategoryEnum category) { this.category = category; }
    public int getAllocatedSeats() { return allocatedSeats; }
    public void setAllocatedSeats(int allocatedSeats) { this.allocatedSeats = allocatedSeats; }
    public int getFilledSeats() { return filledSeats; }
    public void setFilledSeats(int filledSeats) { this.filledSeats = filledSeats; }
    public double getCutoffScore() { return cutoffScore; }
    public void setCutoffScore(double cutoffScore) { this.cutoffScore = cutoffScore; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
