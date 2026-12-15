package com.eduadmit.platform.domain;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "academic_cycles")
public class AcademicCycle {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "cycle_id")
    private Long cycleId;

    @Column(name = "year_label", nullable = false, unique = true, length = 40)
    private String yearLabel;

    @Column(name = "open_date", nullable = false)
    private LocalDate openDate;

    @Column(name = "close_date", nullable = false)
    private LocalDate closeDate;

    @Column(name = "merit_publish_date", nullable = false)
    private LocalDate meritPublishDate;

    @Column(name = "fee_cutoff_date", nullable = false)
    private LocalDate feeCutoffDate;

    @Column(name = "is_active", nullable = false)
    private boolean active = false;

    @Column(name = "weight_xii", nullable = false)
    private double weightXii = 0.40;

    @Column(name = "weight_entrance", nullable = false)
    private double weightEntrance = 0.60;

    public Long getCycleId() { return cycleId; }
    public void setCycleId(Long cycleId) { this.cycleId = cycleId; }
    public String getYearLabel() { return yearLabel; }
    public void setYearLabel(String yearLabel) { this.yearLabel = yearLabel; }
    public LocalDate getOpenDate() { return openDate; }
    public void setOpenDate(LocalDate openDate) { this.openDate = openDate; }
    public LocalDate getCloseDate() { return closeDate; }
    public void setCloseDate(LocalDate closeDate) { this.closeDate = closeDate; }
    public LocalDate getMeritPublishDate() { return meritPublishDate; }
    public void setMeritPublishDate(LocalDate meritPublishDate) { this.meritPublishDate = meritPublishDate; }
    public LocalDate getFeeCutoffDate() { return feeCutoffDate; }
    public void setFeeCutoffDate(LocalDate feeCutoffDate) { this.feeCutoffDate = feeCutoffDate; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public double getWeightXii() { return weightXii; }
    public void setWeightXii(double weightXii) { this.weightXii = weightXii; }
    public double getWeightEntrance() { return weightEntrance; }
    public void setWeightEntrance(double weightEntrance) { this.weightEntrance = weightEntrance; }
}
