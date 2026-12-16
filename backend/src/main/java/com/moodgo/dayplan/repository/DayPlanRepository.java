package com.moodgo.dayplan.repository;

import com.moodgo.dayplan.entity.DayPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DayPlanRepository extends JpaRepository<DayPlan, UUID> {

    List<DayPlan> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<DayPlan> findByShareSlug(String shareSlug);

    boolean existsByShareSlug(String shareSlug);
}
