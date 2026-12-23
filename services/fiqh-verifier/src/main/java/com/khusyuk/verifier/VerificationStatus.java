package com.khusyuk.verifier;

/**
 * Canonical theological verification lifecycle defined in README.md Section 2:
 *   [draft] ---> [peer_reviewed] ---> [verified_by_asatizah] ---> (Production Release)
 */
public enum VerificationStatus {
    DRAFT("draft"),
    PEER_REVIEWED("peer_reviewed"),
    VERIFIED_BY_ASATIZAH("verified_by_asatizah");

    private final String jsonValue;

    VerificationStatus(String jsonValue) {
        this.jsonValue = jsonValue;
    }

    public String jsonValue() {
        return jsonValue;
    }

    public boolean isProductionReady() {
        return this == VERIFIED_BY_ASATIZAH;
    }

    public boolean canTransitionTo(VerificationStatus target) {
        if (this == target) {
            return true;
        }
        return switch (this) {
            case DRAFT -> target == PEER_REVIEWED;
            case PEER_REVIEWED -> target == VERIFIED_BY_ASATIZAH || target == DRAFT;
            case VERIFIED_BY_ASATIZAH -> target == PEER_REVIEWED;
        };
    }

    public static VerificationStatus fromJsonValue(String raw) {
        if (raw == null) {
            throw new IllegalArgumentException("verificationStatus cannot be null");
        }
        for (VerificationStatus status : values()) {
            if (status.jsonValue.equals(raw.trim())) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown verificationStatus: " + raw);
    }
}
