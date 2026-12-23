package com.khusyuk.verifier;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Zero-dependency Java 21 cryptographic & citation governance gate for Khusyuk datasets.
 *
 * Audits src/data/{steps,recitations,prayers}.json for:
 *   1. File presence & valid JSON array root framing
 *   2. Non-empty sourceCitation fields
 *   3. VerificationStatus lifecycle compliance (and strict verified_by_asatizah in --production)
 *   4. Deterministic SHA-256 bundle fingerprint for asatizah release sign-off
 */
public final class KhusyukDatasetVerifier {
    private static final List<String> REQUIRED_FILES = List.of(
        "steps.json",
        "recitations.json",
        "prayers.json"
    );

    private static final Pattern CITATION_PATTERN =
        Pattern.compile("\"sourceCitation\"\\s*:\\s*\"([^\"]*)\"");
    private static final Pattern STATUS_PATTERN =
        Pattern.compile("\"verificationStatus\"\\s*:\\s*\"([^\"]*)\"");

    public record AuditReport(
        String bundleSha256,
        int citationCount,
        int verifiedCount,
        int nonVerifiedCount,
        List<String> errors
    ) {
        public boolean isValid() {
            return errors.isEmpty();
        }
    }

    public AuditReport verifyDirectory(Path dataDir, boolean strictProduction) throws IOException {
        List<String> errors = new ArrayList<>();
        StringBuilder bundleDigestInput = new StringBuilder();
        int citationCount = 0;
        int verifiedCount = 0;
        int nonVerifiedCount = 0;

        for (String fileName : REQUIRED_FILES) {
            Path filePath = dataDir.resolve(fileName);
            if (!Files.exists(filePath)) {
                errors.add("Missing required dataset file: " + filePath);
                continue;
            }

            String content = Files.readString(filePath, StandardCharsets.UTF_8).trim();
            if (!content.startsWith("[") || !content.endsWith("]")) {
                errors.add(fileName + ": root payload must be a JSON array");
            }

            String fileHash = CitationChecksum.sha256File(filePath);
            bundleDigestInput.append(fileName).append(':').append(fileHash).append('\n');

            Matcher citationMatcher = CITATION_PATTERN.matcher(content);
            while (citationMatcher.find()) {
                citationCount++;
                if (citationMatcher.group(1).trim().isEmpty()) {
                    errors.add(fileName + ": empty sourceCitation encountered");
                }
            }

            Matcher statusMatcher = STATUS_PATTERN.matcher(content);
            while (statusMatcher.find()) {
                String rawStatus = statusMatcher.group(1);
                try {
                    VerificationStatus parsed = VerificationStatus.fromJsonValue(rawStatus);
                    if (parsed.isProductionReady()) {
                        verifiedCount++;
                    } else {
                        nonVerifiedCount++;
                        if (strictProduction) {
                            errors.add(
                                fileName + ": production gate rejected status '" + rawStatus + "'"
                            );
                        }
                    }
                } catch (IllegalArgumentException ex) {
                    errors.add(fileName + ": " + ex.getMessage());
                }
            }
        }

        String bundleSha256 = CitationChecksum.sha256Text(bundleDigestInput.toString());
        return new AuditReport(bundleSha256, citationCount, verifiedCount, nonVerifiedCount, errors);
    }

    public static void main(String[] args) throws IOException {
        Path dataDir = Path.of("src/data");
        boolean strictProduction = false;

        for (int i = 0; i < args.length; i++) {
            if ("--production".equals(args[i])) {
                strictProduction = true;
            } else if ("--data-dir".equals(args[i]) && i + 1 < args.length) {
                dataDir = Path.of(args[++i]);
            }
        }

        KhusyukDatasetVerifier verifier = new KhusyukDatasetVerifier();
        AuditReport report = verifier.verifyDirectory(dataDir, strictProduction);

        System.out.printf(
            "[java-verifier] dir=%s mode=%s sha256=%s citations=%d verified=%d pending=%d%n",
            dataDir,
            strictProduction ? "PRODUCTION" : "DEVELOPMENT",
            report.bundleSha256().substring(0, 16),
            report.citationCount(),
            report.verifiedCount(),
            report.nonVerifiedCount()
        );

        if (!report.isValid()) {
            for (String err : report.errors()) {
                System.err.println("[java-verifier] ERROR: " + err);
            }
            System.exit(1);
        }

        System.out.println("[java-verifier] PASSED with 0 errors.");
    }
}
