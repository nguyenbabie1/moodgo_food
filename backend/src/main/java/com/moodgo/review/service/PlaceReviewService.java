package com.moodgo.review.service;

import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.places.entity.Place;
import com.moodgo.places.provider.GooglePlacesProvider;
import com.moodgo.places.provider.GoogleReviewDto;
import com.moodgo.places.repository.PlaceRepository;
import com.moodgo.review.dto.CreateReviewRequest;
import com.moodgo.review.dto.PlaceReviewItemResponse;
import com.moodgo.review.dto.PlaceReviewsBundleResponse;
import com.moodgo.review.entity.PlaceReview;
import com.moodgo.review.repository.PlaceReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PlaceReviewService {

    private static final Pattern SAFE_MEDIA_KEY_PATTERN = Pattern.compile(
            "^(/api/media/)?[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.(jpg|jpeg|png|webp)$"
    );

    private final PlaceReviewRepository reviewRepository;
    private final PlaceRepository placeRepository;
    private final UserRepository userRepository;
    private final GooglePlacesProvider googlePlacesProvider;

    @Transactional(readOnly = true)
    public PlaceReviewsBundleResponse getPlaceReviews(UUID placeId, UUID currentUserId, boolean isAdmin) {
        Place place = placeRepository.findById(placeId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + placeId));

        List<PlaceReview> rawReviews = reviewRepository.findTop50ByPlaceIdOrderByCreatedAtDesc(placeId);
        Set<UUID> userIds = rawReviews.stream()
                .map(PlaceReview::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, User> usersById = userIds.isEmpty()
                ? Map.of()
                : userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        List<PlaceReviewItemResponse> moodgoReviews = rawReviews.stream()
                .map(r -> toItemResponse(r, usersById.get(r.getUserId()), currentUserId, isAdmin))
                .toList();

        String googlePlaceId = "GOOGLE_PLACES".equals(place.getExternalSource())
                ? place.getExternalPlaceId()
                : null;
        List<GoogleReviewDto> googleReviews = (googlePlaceId != null && googlePlacesProvider != null)
                ? googlePlacesProvider.fetchPlaceReviews(googlePlaceId)
                : List.of();

        String googleWriteReviewUrl = googlePlaceId != null
                ? "https://search.google.com/local/writereview?placeid=" + googlePlaceId
                : place.getGoogleMapsUrl();

        return new PlaceReviewsBundleResponse(
                place.getId(),
                place.getAvgRating() != null ? place.getAvgRating() : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                place.getReviewCount() != null ? place.getReviewCount() : moodgoReviews.size(),
                googlePlaceId,
                googleWriteReviewUrl,
                moodgoReviews,
                googleReviews
        );
    }

    @Transactional
    public PlaceReviewItemResponse upsertMyReview(UUID placeId, UUID userId, CreateReviewRequest request) {
        Place place = placeRepository.findById(placeId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa điểm với ID: " + placeId));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản người dùng"));

        String normalizedComment = request.comment() != null && !request.comment().isBlank()
                ? request.comment().trim()
                : null;
        String validatedImageKey = validateImageKey(request.receiptImageKey());

        PlaceReview review = reviewRepository.findByPlaceIdAndUserId(placeId, userId)
                .orElseGet(() -> PlaceReview.builder()
                        .placeId(placeId)
                        .userId(userId)
                        .build());

        review.setRating(request.rating().shortValue());
        review.setComment(normalizedComment);
        review.setActualSpent(request.actualSpent());
        review.setReceiptImageKey(validatedImageKey);
        review.setIsVerifiedVisit(validatedImageKey != null);

        PlaceReview saved = reviewRepository.saveAndFlush(review);

        // Promote user-uploaded real photo to place cover if place currently only has a generic Unsplash fallback
        if (validatedImageKey != null && validatedImageKey.startsWith("/api/media/")) {
            String currentCover = place.getCoverImageKey();
            if (currentCover == null || currentCover.isBlank() || currentCover.contains("images.unsplash.com")) {
                place.setCoverImageKey(validatedImageKey);
                placeRepository.save(place);
            }
        }

        refreshPlaceRatingStats(place);

        return toItemResponse(saved, user, userId, false);
    }

    @Transactional
    public void deleteReview(UUID placeId, UUID reviewId, UUID currentUserId, boolean isAdmin) {
        PlaceReview review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đánh giá"));

        if (!placeId.equals(review.getPlaceId())) {
            throw new ResourceNotFoundException("Đánh giá không thuộc địa điểm này");
        }
        if (!isAdmin && !Objects.equals(review.getUserId(), currentUserId)) {
            throw new AccessDeniedException("Bạn chỉ có thể xóa đánh giá của chính mình");
        }

        reviewRepository.delete(review);
        reviewRepository.flush();

        placeRepository.findById(placeId).ifPresent(this::refreshPlaceRatingStats);
    }

    private void refreshPlaceRatingStats(Place place) {
        long moodgoCount = reviewRepository.countByPlaceId(place.getId());
        Double avg = reviewRepository.findAverageRatingByPlaceId(place.getId());
        if (moodgoCount > 0 && avg != null) {
            place.setAvgRating(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
            place.setReviewCount((int) Math.max(moodgoCount, place.getReviewCount() != null ? place.getReviewCount() : 0));
            placeRepository.save(place);
        }
    }

    private PlaceReviewItemResponse toItemResponse(
            PlaceReview review,
            User author,
            UUID currentUserId,
            boolean isAdmin
    ) {
        boolean canDelete = currentUserId != null
                && (isAdmin || Objects.equals(review.getUserId(), currentUserId));
        return new PlaceReviewItemResponse(
                review.getId(),
                review.getPlaceId(),
                review.getUserId(),
                author != null ? author.getFullName() : "Thành viên MoodGo",
                author != null ? author.getAvatarUrl() : null,
                review.getRating() != null ? review.getRating().intValue() : 5,
                review.getComment(),
                review.getActualSpent(),
                review.getReceiptImageKey(),
                Boolean.TRUE.equals(review.getIsVerifiedVisit()),
                review.getCreatedAt(),
                review.getUpdatedAt(),
                canDelete
        );
    }

    private String validateImageKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            return null;
        }
        String trimmed = rawKey.trim();
        if (trimmed.length() > 500 || trimmed.contains("..") || trimmed.contains(" ")) {
            throw new IllegalArgumentException("Đường dẫn ảnh đính kèm không hợp lệ");
        }
        if (SAFE_MEDIA_KEY_PATTERN.matcher(trimmed).matches()) {
            return trimmed;
        }
        try {
            URI uri = new URI(trimmed);
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isBlank()) {
                return trimmed;
            }
        } catch (URISyntaxException ignored) {
            // Fall through
        }
        throw new IllegalArgumentException("Ảnh đính kèm chỉ chấp nhận ảnh tải lên (/api/media/...) hoặc URL https://");
    }
}
