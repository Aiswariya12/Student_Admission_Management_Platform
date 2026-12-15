package com.eduadmit.platform.security;

import jakarta.servlet.http.HttpServletRequest;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Locale;

public final class SecurityUtils {
    private SecurityUtils() {}

    public static String getClientIp(HttpServletRequest req) {
        if (req == null) return "127.0.0.1";
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "127.0.0.1";
    }

    public static String sanitizeHtml(String input) {
        if (input == null) return null;
        return input
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#x27;")
            .replace("/", "&#x2F;");
    }

    public static String computeSha256(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 computation failed", e);
        }
    }

    public static ValidationResult validateUploadedBinary(byte[] bytes, String fileName, String claimedMime) {
        long maxBytes = 2L * 1024L * 1024L;
        if (bytes == null || bytes.length == 0) {
            return ValidationResult.fail("Uploaded file is empty.");
        }
        if (bytes.length > maxBytes) {
            return ValidationResult.fail(String.format(Locale.ROOT,
                "File exceeds maximum allowed size of 2 MB (%.2f MB).", bytes.length / (1024.0 * 1024.0)));
        }
        String lower = fileName == null ? "" : fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".exe") || lower.endsWith(".bat") || lower.endsWith(".sh") || lower.endsWith(".js")) {
            return ValidationResult.fail("Executable or script file extensions are strictly prohibited.");
        }
        if (bytes.length >= 2 && (bytes[0] & 0xFF) == 0x4D && (bytes[1] & 0xFF) == 0x5A) {
            return ValidationResult.fail("Binary header inspection detected an executable (MZ) payload.");
        }

        boolean isPdf = bytes.length >= 5
            && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F' && bytes[4] == '-';
        boolean isJpeg = bytes.length >= 3
            && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
        boolean isPng = bytes.length >= 4
            && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G';

        if (isPdf && ("application/pdf".equalsIgnoreCase(claimedMime) || lower.endsWith(".pdf"))) {
            return ValidationResult.ok("application/pdf");
        }
        if (isJpeg && ("image/jpeg".equalsIgnoreCase(claimedMime) || "image/jpg".equalsIgnoreCase(claimedMime)
            || lower.endsWith(".jpg") || lower.endsWith(".jpeg"))) {
            return ValidationResult.ok("image/jpeg");
        }
        if (isPng && ("image/png".equalsIgnoreCase(claimedMime) || lower.endsWith(".png"))) {
            return ValidationResult.ok("image/png");
        }
        return ValidationResult.fail("Invalid file format. Only authentic PDF, JPEG, or PNG files matching their binary headers are permitted.");
    }

    public static String signRazorpayPayload(String payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(raw);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 signing failed", e);
        }
    }

    public static boolean verifyRazorpayHmac(String payload, String signatureHeader, String secret) {
        if (signatureHeader == null || signatureHeader.isBlank()) return false;
        String expected = signRazorpayPayload(payload, secret);
        return MessageDigest.isEqual(
            expected.getBytes(StandardCharsets.UTF_8),
            signatureHeader.getBytes(StandardCharsets.UTF_8)
        );
    }

    public record ValidationResult(boolean valid, String detectedMime, String error) {
        static ValidationResult ok(String mime) { return new ValidationResult(true, mime, null); }
        static ValidationResult fail(String err) { return new ValidationResult(false, null, err); }
    }
}
