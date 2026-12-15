package com.eduadmit.platform.security;

import com.eduadmit.platform.domain.Enums;

public record AuthPrincipal(
    Long userId,
    String email,
    Enums.RoleEnum role,
    String fullName
) {}
