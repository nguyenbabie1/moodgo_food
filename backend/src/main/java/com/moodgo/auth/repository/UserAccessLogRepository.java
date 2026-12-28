package com.moodgo.auth.repository;

import com.moodgo.auth.entity.UserAccessLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface UserAccessLogRepository extends JpaRepository<UserAccessLog, Long> {

    List<UserAccessLog> findTop10ByUserIdOrderByCreatedAtDesc(UUID userId);

    Page<UserAccessLog> findByAction(String action, Pageable pageable);

    @Query("""
            SELECT l FROM UserAccessLog l
            WHERE LOWER(COALESCE(l.email, '')) LIKE :pattern ESCAPE '!'
               OR LOWER(COALESCE(l.ipAddress, '')) LIKE :pattern ESCAPE '!'
            """)
    Page<UserAccessLog> searchByKeyword(@Param("pattern") String pattern, Pageable pageable);

    @Query("""
            SELECT l FROM UserAccessLog l
            WHERE l.action = :action
              AND (LOWER(COALESCE(l.email, '')) LIKE :pattern ESCAPE '!'
                OR LOWER(COALESCE(l.ipAddress, '')) LIKE :pattern ESCAPE '!')
            """)
    Page<UserAccessLog> searchByActionAndKeyword(
            @Param("action") String action,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    long countByCreatedAtAfter(Instant cutoff);

    long countByActionAndCreatedAtAfter(String action, Instant cutoff);

    @Query("""
            SELECT COUNT(DISTINCT l.userId) FROM UserAccessLog l
            WHERE l.userId IS NOT NULL
              AND l.createdAt > :cutoff
            """)
    long countDistinctActiveUsersSince(@Param("cutoff") Instant cutoff);
}
