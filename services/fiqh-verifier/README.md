# Khusyuk Java Fiqh Verifier (`services/fiqh-verifier`)

Zero-dependency **Java 21** cryptographic citation & verification lifecycle gate complementing the TypeScript/Zod schemas and Python *harakat* auditor.

## Compile & Run Locally (JDK 21+)

```bash
javac -d services/fiqh-verifier/build \
  services/fiqh-verifier/src/main/java/com/khusyuk/verifier/*.java \
  services/fiqh-verifier/src/test/java/com/khusyuk/verifier/*.java

# Run self-contained Java test suite
java -cp services/fiqh-verifier/build com.khusyuk.verifier.KhusyukVerifierTest

# Verify curated JSON datasets (development or --production gate)
java -cp services/fiqh-verifier/build com.khusyuk.verifier.KhusyukDatasetVerifier --data-dir src/data
```
