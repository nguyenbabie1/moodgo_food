package com.moodgo.pricing.repository;

import com.moodgo.pricing.entity.PlacePriceUpdate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlacePriceUpdateRepository extends JpaRepository<PlacePriceUpdate, UUID> {

    List<PlacePriceUpdate> findByPlaceIdAndCreatedAtAfterOrderByCreatedAtDesc(UUID placeId, Instant since);

    List<PlacePriceUpdate> findByPlaceIdInAndCreatedAtAfterOrderByCreatedAtDesc(Collection<UUID> placeIds, Instant since);

    Optional<PlacePriceUpdate> findTopByPlaceIdOrderByCreatedAtDesc(UUID placeId);
}
