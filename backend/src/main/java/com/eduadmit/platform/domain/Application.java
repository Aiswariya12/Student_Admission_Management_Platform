package com.eduadmit.platform.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "applications",
    uniqueConstraints = @UniqueConstraint(columnNames = {"applicant_id", "cycle_id"})
)
public class Application {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "app_id")
    private Long appId;

    @Column(name = "application_no", nullable = false, unique = true, length = 40)
    private String applicationNo;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "applicant_id", nullable = false)
    private ApplicantProfile applicant;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "cycle_id", nullable = false)
    private AcademicCycle cycle;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "pref1_prog_id", nullable = false)
    private Program pref1Prog;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "pref2_prog_id")
    private Program pref2Prog;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "pref3_prog_id")
    private Program pref3Prog;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Enums.AppStatusEnum status = Enums.AppStatusEnum.DRAFT;

    @Column(name = "composite_score")
    private Double compositeScore;

    @Column(name = "merit_rank")
    private Integer meritRank;

    @Column(name = "declaration_accepted", nullable = false)
    private boolean declarationAccepted = false;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getAppId() { return appId; }
    public void setAppId(Long appId) { this.appId = appId; }
    public String getApplicationNo() { return applicationNo; }
    public void setApplicationNo(String applicationNo) { this.applicationNo = applicationNo; }
    public ApplicantProfile getApplicant() { return applicant; }
    public void setApplicant(ApplicantProfile applicant) { this.applicant = applicant; }
    public AcademicCycle getCycle() { return cycle; }
    public void setCycle(AcademicCycle cycle) { this.cycle = cycle; }
    public Program getPref1Prog() { return pref1Prog; }
    public void setPref1Prog(Program pref1Prog) { this.pref1Prog = pref1Prog; }
    public Program getPref2Prog() { return pref2Prog; }
    public void setPref2Prog(Program pref2Prog) { this.pref2Prog = pref2Prog; }
    public Program getPref3Prog() { return pref3Prog; }
    public void setPref3Prog(Program pref3Prog) { this.pref3Prog = pref3Prog; }
    public Enums.AppStatusEnum getStatus() { return status; }
    public void setStatus(Enums.AppStatusEnum status) { this.status = status; }
    public Double getCompositeScore() { return compositeScore; }
    public void setCompositeScore(Double compositeScore) { this.compositeScore = compositeScore; }
    public Integer getMeritRank() { return meritRank; }
    public void setMeritRank(Integer meritRank) { this.meritRank = meritRank; }
    public boolean isDeclarationAccepted() { return declarationAccepted; }
    public void setDeclarationAccepted(boolean declarationAccepted) { this.declarationAccepted = declarationAccepted; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
