package com.eduadmit.platform.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "documents",
    uniqueConstraints = @UniqueConstraint(columnNames = {"app_id", "doc_type"})
)
public class DocumentRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "doc_id")
    private Long docId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "app_id", nullable = false)
    private Application application;

    @Enumerated(EnumType.STRING)
    @Column(name = "doc_type", nullable = false, length = 40)
    private Enums.DocTypeEnum docType;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "mime_type", nullable = false, length = 100)
    private String mimeType;

    @Column(name = "file_size", nullable = false)
    private long fileSize;

    @Column(name = "file_url", nullable = false, length = 255)
    private String fileUrl;

    @Column(name = "sha256_hash", nullable = false, length = 64)
    private String sha256Hash;

    @Enumerated(EnumType.STRING)
    @Column(name = "verify_status", nullable = false, length = 20)
    private Enums.VerifyStatusEnum verifyStatus = Enums.VerifyStatusEnum.PENDING;

    @Column(name = "verifier_remarks", columnDefinition = "TEXT")
    private String verifierRemarks;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "verified_by")
    private User verifiedBy;

    @Column(name = "uploaded_at", nullable = false)
    private Instant uploadedAt = Instant.now();

    @Column(name = "verified_at")
    private Instant verifiedAt;

    public Long getDocId() { return docId; }
    public void setDocId(Long docId) { this.docId = docId; }
    public Application getApplication() { return application; }
    public void setApplication(Application application) { this.application = application; }
    public Enums.DocTypeEnum getDocType() { return docType; }
    public void setDocType(Enums.DocTypeEnum docType) { this.docType = docType; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }
    public long getFileSize() { return fileSize; }
    public void setFileSize(long fileSize) { this.fileSize = fileSize; }
    public String getFileUrl() { return fileUrl; }
    public void setFileUrl(String fileUrl) { this.fileUrl = fileUrl; }
    public String getSha256Hash() { return sha256Hash; }
    public void setSha256Hash(String sha256Hash) { this.sha256Hash = sha256Hash; }
    public Enums.VerifyStatusEnum getVerifyStatus() { return verifyStatus; }
    public void setVerifyStatus(Enums.VerifyStatusEnum verifyStatus) { this.verifyStatus = verifyStatus; }
    public String getVerifierRemarks() { return verifierRemarks; }
    public void setVerifierRemarks(String verifierRemarks) { this.verifierRemarks = verifierRemarks; }
    public User getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(User verifiedBy) { this.verifiedBy = verifiedBy; }
    public Instant getUploadedAt() { return uploadedAt; }
    public void setUploadedAt(Instant uploadedAt) { this.uploadedAt = uploadedAt; }
    public Instant getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }
}
