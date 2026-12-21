package com.eduadmit.platform.domain;

public final class Enums {
    private Enums() {}

    public enum RoleEnum {
        APPLICANT, DOC_VERIFIER, ADMISSION_OFFICER, SUPER_ADMIN
    }

    public enum CategoryEnum {
        UNRESERVED(0.0),
        OBC(5.0),
        SC(10.0),
        ST(10.0),
        EWS(0.0);

        private final double relaxation;

        CategoryEnum(double relaxation) {
            this.relaxation = relaxation;
        }

        public double getRelaxation() {
            return relaxation;
        }
    }

    public enum AppStatusEnum {
        DRAFT, SUBMITTED, DOC_PENDING, QUERY_RAISED, VERIFIED, SEAT_ALLOTTED, WAITLISTED, ENROLLED, REJECTED
    }

    public enum DocTypeEnum {
        CLASS_X_MARKSHEET,
        CLASS_XII_MARKSHEET,
        ENTRANCE_SCORECARD,
        PHOTO_SIGNATURE,
        GOVT_PHOTO_ID,
        CATEGORY_CERTIFICATE
    }

    public enum VerifyStatusEnum {
        PENDING, VERIFIED, QUERY_RAISED
    }

    public enum AllocStatusEnum {
        OFFERED, CONFIRMED, WAITLISTED, EXPIRED, SUPERSEDED
    }

    public enum PayStatusEnum {
        CREATED, VERIFIED, FAILED
    }

    public enum FeeTypeEnum {
        APPLICATION_FEE, ADMISSION_FEE
    }

    public enum NotificationChannel {
        EMAIL, SMS, IN_APP
    }
}
