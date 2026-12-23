package com.khusyuk.verifier;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Self-contained Java test runner verifying lifecycle transitions, SHA-256 determinism,
 * and dataset citation/production gating without external test jars.
 */
public final class KhusyukVerifierTest {
    private static void assertTrue(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError("Assertion failed: " + message);
        }
    }

    public static void main(String[] args) throws Exception {
        // 1. State transition checks
        assertTrue(
            VerificationStatus.DRAFT.canTransitionTo(VerificationStatus.PEER_REVIEWED),
            "draft -> peer_reviewed must be allowed"
        );
        assertTrue(
            !VerificationStatus.DRAFT.canTransitionTo(VerificationStatus.VERIFIED_BY_ASATIZAH),
            "draft -> verified_by_asatizah direct skip must be blocked"
        );
        assertTrue(
            VerificationStatus.PEER_REVIEWED.canTransitionTo(VerificationStatus.VERIFIED_BY_ASATIZAH),
            "peer_reviewed -> verified_by_asatizah must be allowed"
        );
        assertTrue(
            VerificationStatus.fromJsonValue("verified_by_asatizah").isProductionReady(),
            "verified_by_asatizah must be production ready"
        );

        // 2. SHA-256 determinism
        String hash1 = CitationChecksum.sha256Text("synthetic-citation");
        String hash2 = CitationChecksum.sha256Text("synthetic-citation");
        assertTrue(hash1.equals(hash2) && hash1.length() == 64, "SHA-256 must be deterministic 64-char hex");

        // 3. Directory audit in dev vs production modes using temporary non-religious fixtures
        Path tmpDir = Files.createTempDirectory("khusyuk-java-verifier-");
        try {
            Files.writeString(
                tmpDir.resolve("steps.json"),
                "[{\"sourceCitation\":\"Synthetic Ref 1\",\"verificationStatus\":\"draft\"}]"
            );
            Files.writeString(tmpDir.resolve("recitations.json"), "[]");
            Files.writeString(tmpDir.resolve("prayers.json"), "[]");

            KhusyukDatasetVerifier verifier = new KhusyukDatasetVerifier();
            KhusyukDatasetVerifier.AuditReport devReport = verifier.verifyDirectory(tmpDir, false);
            assertTrue(devReport.isValid(), "Dev mode should accept cited draft entries");
            assertTrue(devReport.citationCount() == 1, "Expected 1 citation");

            KhusyukDatasetVerifier.AuditReport prodReport = verifier.verifyDirectory(tmpDir, true);
            assertTrue(!prodReport.isValid(), "Production mode must reject draft entries");
        } finally {
            Files.deleteIfExists(tmpDir.resolve("steps.json"));
            Files.deleteIfExists(tmpDir.resolve("recitations.json"));
            Files.deleteIfExists(tmpDir.resolve("prayers.json"));
            Files.deleteIfExists(tmpDir);
        }

        System.out.println("[java-verifier-test] All Java verifier assertions passed.");
    }
}
