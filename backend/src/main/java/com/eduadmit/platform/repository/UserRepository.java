package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    long countByRole(com.eduadmit.platform.domain.Enums.RoleEnum role);
}
