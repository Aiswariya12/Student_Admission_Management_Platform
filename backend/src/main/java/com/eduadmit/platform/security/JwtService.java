package com.eduadmit.platform.security;

import com.eduadmit.platform.domain.Enums;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey key;
    private final long expirationMs;

    public JwtService(
        @Value("${eduadmit.jwt.secret}") String secret,
        @Value("${eduadmit.jwt.expiration-ms:28800000}") long expirationMs
    ) {
        String padded = secret.length() >= 32 ? secret : (secret + "00000000000000000000000000000000").substring(0, 32);
        this.key = Keys.hmacShaKeyFor(padded.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    public String generateToken(AuthPrincipal principal) {
        Date now = new Date();
        Date exp = new Date(now.getTime() + expirationMs);
        return Jwts.builder()
            .subject(String.valueOf(principal.userId()))
            .claim("user_id", principal.userId())
            .claim("email", principal.email())
            .claim("role", principal.role().name())
            .claim("full_name", principal.fullName())
            .issuedAt(now)
            .expiration(exp)
            .signWith(key)
            .compact();
    }

    public AuthPrincipal parseToken(String token) {
        Claims claims = Jwts.parser()
            .verifyWith(key)
            .build()
            .parseSignedClaims(token)
            .getPayload();

        Number uid = claims.get("user_id", Number.class);
        String email = claims.get("email", String.class);
        String roleStr = claims.get("role", String.class);
        String fullName = claims.get("full_name", String.class);
        return new AuthPrincipal(uid.longValue(), email, Enums.RoleEnum.valueOf(roleStr), fullName);
    }
}
