package com.moodgo.auth.repository;

import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    Page<User> findByRole(Role role, Pageable pageable);

    @Query("""
            SELECT u FROM User u
            WHERE LOWER(u.email) LIKE :pattern ESCAPE '!'
               OR LOWER(u.fullName) LIKE :pattern ESCAPE '!'
            """)
    Page<User> searchByKeyword(@Param("pattern") String pattern, Pageable pageable);

    @Query("""
            SELECT u FROM User u
            WHERE u.role = :role
              AND (LOWER(u.email) LIKE :pattern ESCAPE '!'
                OR LOWER(u.fullName) LIKE :pattern ESCAPE '!')
            """)
    Page<User> searchByRoleAndKeyword(@Param("role") Role role, @Param("pattern") String pattern, Pageable pageable);

    long countByRole(Role role);

    long countByCreatedAtAfter(Instant cutoff);
}
