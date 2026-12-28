package com.moodgo.review.service;

import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import com.moodgo.places.entity.Place;
import com.moodgo.places.provider.GooglePlacesProvider;
import com.moodgo.places.provider.GoogleReviewDto;
import com.moodgo.places.repository.PlaceRepository;
import com.moodgo.review.dto.CreateReviewRequest;
import com.moodgo.review.dto.PlaceReviewItemResponse;
import com.moodgo.review.dto.PlaceReviewsBundleResponse;
import com.moodgo.review.entity.PlaceReview;
import com.moodgo.review.repository.PlaceReviewRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlaceReviewServiceTest {

    @Mock
    private PlaceReviewRepository reviewRepository;

    @Mock
    private PlaceRepository placeRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private GooglePlacesProvider googlePlacesProvider;

    @InjectMocks
    private PlaceReviewService reviewService;

    @Test
    void getPlaceReviewsShouldCombineMoodgoAndGoogleReviews() {
        UUID placeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Place place = Place.builder()
                .id(placeId)
                .name("Phở Thìn")
                .externalSource("GOOGLE_PLACES")
                .externalPlaceId("ChIJ_test_place_123")
                .avgRating(BigDecimal.valueOf(4.60))
                .reviewCount(100)
                .build();
        PlaceReview review = PlaceReview.builder()
                .id(UUID.randomUUID())
                .placeId(placeId)
                .userId(userId)
                .rating((short) 5)
                .comment("Nước dùng đậm đà")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        User author = User.builder()
                .id(userId)
                .fullName("Minh Anh")
                .role(Role.USER)
                .build();
        GoogleReviewDto googleRev = new GoogleReviewDto(
                "Google User", null, null, 5, "1 tuần trước", "Rất ngon", null
        );

        when(placeRepository.findById(placeId)).thenReturn(Optional.of(place));
        when(reviewRepository.findTop50ByPlaceIdOrderByCreatedAtDesc(placeId)).thenReturn(List.of(review));
        when(userRepository.findAllById(any())).thenReturn(List.of(author));
        when(googlePlacesProvider.fetchPlaceReviews("ChIJ_test_place_123")).thenReturn(List.of(googleRev));

        PlaceReviewsBundleResponse bundle = reviewService.getPlaceReviews(placeId, userId, false);

        assertThat(bundle.moodgoReviews()).hasSize(1);
        assertThat(bundle.moodgoReviews().get(0).canDelete()).isTrue();
        assertThat(bundle.googleReviews()).hasSize(1);
        assertThat(bundle.googleWriteReviewUrl()).isEqualTo("https://search.google.com/local/writereview?placeid=ChIJ_test_place_123");
    }

    @Test
    void upsertMyReviewShouldPersistAndRejectUnsafeReceiptUrl() {
        UUID placeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Place place = Place.builder().id(placeId).name("Quán A").reviewCount(0).build();
        User user = User.builder().id(userId).fullName("Trang").role(Role.USER).build();

        when(placeRepository.findById(placeId)).thenReturn(Optional.of(place));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(reviewRepository.findByPlaceIdAndUserId(placeId, userId)).thenReturn(Optional.empty());
        when(reviewRepository.saveAndFlush(any(PlaceReview.class))).thenAnswer(inv -> {
            PlaceReview r = inv.getArgument(0);
            r.setId(UUID.randomUUID());
            r.setCreatedAt(Instant.now());
            r.setUpdatedAt(Instant.now());
            return r;
        });
        when(reviewRepository.countByPlaceId(placeId)).thenReturn(1L);
        when(reviewRepository.findAverageRatingByPlaceId(placeId)).thenReturn(5.0);

        PlaceReviewItemResponse saved = reviewService.upsertMyReview(
                placeId, userId, new CreateReviewRequest(5, "Quán đẹp", 65000, null)
        );
        assertThat(saved.rating()).isEqualTo(5);
        assertThat(saved.comment()).isEqualTo("Quán đẹp");
        verify(placeRepository).save(place);

        assertThatThrownBy(() -> reviewService.upsertMyReview(
                placeId, userId, new CreateReviewRequest(5, "Test", 50000, "javascript:alert(1)")
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deleteReviewShouldBlockOtherUsersFromDeletingSomeoneElsesReview() {
        UUID placeId = UUID.randomUUID();
        UUID reviewId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID otherId = UUID.randomUUID();

        PlaceReview review = PlaceReview.builder().id(reviewId).placeId(placeId).userId(ownerId).build();
        when(reviewRepository.findById(reviewId)).thenReturn(Optional.of(review));

        assertThatThrownBy(() -> reviewService.deleteReview(placeId, reviewId, otherId, false))
                .isInstanceOf(AccessDeniedException.class);
    }
}
