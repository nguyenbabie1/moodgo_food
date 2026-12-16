package com.moodgo.dayplan.repository;

import com.moodgo.dayplan.entity.DayPlanItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DayPlanItemRepository extends JpaRepository<DayPlanItem, UUID> {

    List<DayPlanItem> findByPlanIdOrderBySlotOrderAsc(UUID planId);

    List<DayPlanItem> findByPlanIdInOrderByPlanIdAscSlotOrderAsc(Collection<UUID> planIds);

    Optional<DayPlanItem> findByIdAndPlanId(UUID id, UUID planId);

    void deleteByPlanId(UUID planId);
}
