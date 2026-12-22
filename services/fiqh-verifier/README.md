# Khushuk Java Fiqh Verifier (`services/fiqh-verifier`)

Zero-dependency **Java 21** cryptographic citation & verification lifecycle gate complementing the TypeScript/Zod schemas and Python *harakat* auditor.

## Compile & Run Locally (JDK 21+)

```bash
javac -d services/fiqh-verifier/build \
  services/fiqh-verifier/src/main/java/com/khushuk/verifier/*.java \
  services/fiqh-verifier/src/test/java/com/khushuk/verifier/*.java

# Run self-contained Java test suite
java -cp services/fiqh-verifier/build com.khushuk.verifier.KhushukVerifierTest

# Verify curated JSON datasets (development or --production gate)
java -cp services/fiqh-verifier/build com.khushuk.verifier.KhushukDatasetVerifier --data-dir src/data
```
