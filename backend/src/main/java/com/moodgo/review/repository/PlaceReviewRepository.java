package com.moodgo.review.repository;

import com.moodgo.review.entity.PlaceReview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlaceReviewRepository extends JpaRepository<PlaceReview, UUID> {

    List<PlaceReview> findTop50ByPlaceIdOrderByCreatedAtDesc(UUID placeId);

    Optional<PlaceReview> findByPlaceIdAndUserId(UUID placeId, UUID userId);

    long countByPlaceId(UUID placeId);

    @Query("SELECT AVG(r.rating) FROM PlaceReview r WHERE r.placeId = :placeId")
    Double findAverageRatingByPlaceId(@Param("placeId") UUID placeId);
}
