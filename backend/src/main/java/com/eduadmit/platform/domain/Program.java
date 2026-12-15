package com.eduadmit.platform.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "programs")
public class Program {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "program_id")
    private Long programId;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 180)
    private String title;

    @Column(name = "degree_level", nullable = false, length = 64)
    private String degreeLevel;

    @Column(nullable = false, length = 160)
    private String department;

    @Column(name = "duration_years", nullable = false)
    private int durationYears;

    @Column(name = "total_intake", nullable = false)
    private int totalIntake;

    @Column(name = "min_cutoff_pct", nullable = false)
    private double minCutoffPct;

    @Column(name = "annual_fee", nullable = false)
    private int annualFee;

    @Column(name = "prev_year_cutoff", nullable = false)
    private double prevYearCutoff = 75.0;

    public Long getProgramId() { return programId; }
    public void setProgramId(Long programId) { this.programId = programId; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDegreeLevel() { return degreeLevel; }
    public void setDegreeLevel(String degreeLevel) { this.degreeLevel = degreeLevel; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public int getDurationYears() { return durationYears; }
    public void setDurationYears(int durationYears) { this.durationYears = durationYears; }
    public int getTotalIntake() { return totalIntake; }
    public void setTotalIntake(int totalIntake) { this.totalIntake = totalIntake; }
    public double getMinCutoffPct() { return minCutoffPct; }
    public void setMinCutoffPct(double minCutoffPct) { this.minCutoffPct = minCutoffPct; }
    public int getAnnualFee() { return annualFee; }
    public void setAnnualFee(int annualFee) { this.annualFee = annualFee; }
    public double getPrevYearCutoff() { return prevYearCutoff; }
    public void setPrevYearCutoff(double prevYearCutoff) { this.prevYearCutoff = prevYearCutoff; }
}
