package com.eduadmit.platform.domain;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "applicant_profiles")
public class ApplicantProfile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "profile_id")
    private Long profileId;

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;

    @Column(nullable = false)
    private LocalDate dob;

    @Column(length = 32)
    private String gender = "Prefer not to say";

    @Column(length = 32)
    private String phone = "";

    @Column(length = 255)
    private String address = "";

    @Column(name = "guardian_name", length = 160)
    private String guardianName = "";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Enums.CategoryEnum category = Enums.CategoryEnum.UNRESERVED;

    @Column(name = "board_x_name", length = 120)
    private String boardXName = "CBSE";

    @Column(name = "board_x_pct", nullable = false)
    private double boardXPct = 0.0;

    @Column(name = "board_xii_name", length = 120)
    private String boardXiiName = "CBSE";

    @Column(name = "board_xii_pct", nullable = false)
    private double boardXiiPct = 0.0;

    @Column(name = "board_xii_core_pct", nullable = false)
    private double boardXiiCorePct = 0.0;

    @Column(length = 40)
    private String stream = "PCM";

    @Column(name = "entrance_exam", length = 80)
    private String entranceExam = "JEE Main 2026";

    @Column(name = "entrance_roll_no", length = 64)
    private String entranceRollNo = "";

    @Column(name = "entrance_pct", nullable = false)
    private double entrancePct = 0.0;

    @Column(name = "all_india_rank")
    private Integer allIndiaRank;

    @Column(name = "dpdp_consent", nullable = false)
    private boolean dpdpConsent = true;

    public Long getProfileId() { return profileId; }
    public void setProfileId(Long profileId) { this.profileId = profileId; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public LocalDate getDob() { return dob; }
    public void setDob(LocalDate dob) { this.dob = dob; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getGuardianName() { return guardianName; }
    public void setGuardianName(String guardianName) { this.guardianName = guardianName; }
    public Enums.CategoryEnum getCategory() { return category; }
    public void setCategory(Enums.CategoryEnum category) { this.category = category; }
    public String getBoardXName() { return boardXName; }
    public void setBoardXName(String boardXName) { this.boardXName = boardXName; }
    public double getBoardXPct() { return boardXPct; }
    public void setBoardXPct(double boardXPct) { this.boardXPct = boardXPct; }
    public String getBoardXiiName() { return boardXiiName; }
    public void setBoardXiiName(String boardXiiName) { this.boardXiiName = boardXiiName; }
    public double getBoardXiiPct() { return boardXiiPct; }
    public void setBoardXiiPct(double boardXiiPct) { this.boardXiiPct = boardXiiPct; }
    public double getBoardXiiCorePct() { return boardXiiCorePct; }
    public void setBoardXiiCorePct(double boardXiiCorePct) { this.boardXiiCorePct = boardXiiCorePct; }
    public String getStream() { return stream; }
    public void setStream(String stream) { this.stream = stream; }
    public String getEntranceExam() { return entranceExam; }
    public void setEntranceExam(String entranceExam) { this.entranceExam = entranceExam; }
    public String getEntranceRollNo() { return entranceRollNo; }
    public void setEntranceRollNo(String entranceRollNo) { this.entranceRollNo = entranceRollNo; }
    public double getEntrancePct() { return entrancePct; }
    public void setEntrancePct(double entrancePct) { this.entrancePct = entrancePct; }
    public Integer getAllIndiaRank() { return allIndiaRank; }
    public void setAllIndiaRank(Integer allIndiaRank) { this.allIndiaRank = allIndiaRank; }
    public boolean isDpdpConsent() { return dpdpConsent; }
    public void setDpdpConsent(boolean dpdpConsent) { this.dpdpConsent = dpdpConsent; }
}
