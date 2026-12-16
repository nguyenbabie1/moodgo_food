package com.moodgo.dayplan.service;

import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.common.exception.UnauthorizedException;
import com.moodgo.dayplan.dto.DayPlanGenerateRequest;
import com.moodgo.dayplan.dto.DayPlanItemResponse;
import com.moodgo.dayplan.dto.DayPlanResponse;
import com.moodgo.dayplan.dto.DayPlanSaveItemRequest;
import com.moodgo.dayplan.dto.DayPlanSaveRequest;
import com.moodgo.dayplan.dto.DayPlanSwapItemRequest;
import com.moodgo.dayplan.entity.DayPlan;
import com.moodgo.dayplan.entity.DayPlanItem;
import com.moodgo.dayplan.repository.DayPlanItemRepository;
import com.moodgo.dayplan.repository.DayPlanRepository;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import com.moodgo.pricing.service.PricingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class DayPlanService {

    public static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]+$");
    private static final String SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
    private static final int SLUG_RANDOM_LENGTH = 10;
    private static final int MAX_TITLE_LENGTH = 160;
    private static final String DEFAULT_AUTHOR_NAME = "Người dùng MoodGo";
    private static final String CLONE_TITLE_PREFIX = "(Bản sao) ";

    private final DayPlanRepository dayPlanRepository;
    private final DayPlanItemRepository dayPlanItemRepository;
    private final PlaceSpatialRepository placeSpatialRepository;
    private final UserRepository userRepository;
    private final DayPlanGeneratorService dayPlanGeneratorService;
    private final SecureRandom secureRandom;

    @Autowired
    public DayPlanService(
            DayPlanRepository dayPlanRepository,
            DayPlanItemRepository dayPlanItemRepository,
            PlaceSpatialRepository placeSpatialRepository,
            UserRepository userRepository,
            DayPlanGeneratorService dayPlanGeneratorService
    ) {
        this(
                dayPlanRepository,
                dayPlanItemRepository,
                placeSpatialRepository,
                userRepository,
                dayPlanGeneratorService,
                new SecureRandom()
        );
    }

    public DayPlanService(
            DayPlanRepository dayPlanRepository,
            DayPlanItemRepository dayPlanItemRepository,
            PlaceSpatialRepository placeSpatialRepository,
            UserRepository userRepository,
            DayPlanGeneratorService dayPlanGeneratorService,
            SecureRandom secureRandom
    ) {
        this.dayPlanRepository = dayPlanRepository;
        this.dayPlanItemRepository = dayPlanItemRepository;
        this.placeSpatialRepository = placeSpatialRepository;
        this.userRepository = userRepository;
        this.dayPlanGeneratorService = dayPlanGeneratorService;
        this.secureRandom = secureRandom;
    }

    @Transactional
    public DayPlanResponse savePlan(UUID userId, DayPlanSaveRequest req) {
        requireAuthenticated(userId);
        validateSaveItems(req.items());

        List<DayPlanSaveItemRequest> sortedItems = req.items().stream()
                .sorted(Comparator.comparingInt(DayPlanSaveItemRequest::slotOrder))
                .toList();

        Set<UUID> requestedPlaceIds = new LinkedHashSet<>();
        for (DayPlanSaveItemRequest item : sortedItems) {
            requestedPlaceIds.add(item.placeId());
        }

        List<PlaceRow> activePlaces = placeSpatialRepository.findByIdsWithCoordinates(requestedPlaceIds, true);
        Map<UUID, PlaceRow> placeById = indexPlaces(activePlaces);
        if (placeById.size() != requestedPlaceIds.size()) {
            throw new ResourceNotFoundException("Một hoặc nhiều địa điểm không tồn tại hoặc chưa được kích hoạt");
        }

        Map<UUID, DayPlanGeneratorService.ResolvedPricing> pricingByPlaceId =
                dayPlanGeneratorService.resolvePricingForPlaces(activePlaces);

        int estimatedTotal = 0;
        List<Integer> resolvedCosts = new ArrayList<>(sortedItems.size());
        for (DayPlanSaveItemRequest item : sortedItems) {
            DayPlanGeneratorService.ResolvedPricing pricing = pricingByPlaceId.get(item.placeId());
            int cost = item.estimatedCost() != null
                    ? Math.max(0, item.estimatedCost())
                    : (pricing != null ? pricing.estimatedCost() : 0);
            resolvedCosts.add(cost);
            estimatedTotal += cost;
        }

        String normalizedMood = DayPlanGenerateRequest.normalizeMoodAlias(req.mood());
        String weatherContext = trimToNull(req.weatherContext());
        String shareSlug = generateUniqueShareSlug();

        DayPlan plan = DayPlan.builder()
                .userId(userId)
                .title(req.title().trim())
                .totalBudget(req.totalBudget())
                .estimatedTotal(estimatedTotal)
                .weatherContext(weatherContext)
                .mood(normalizedMood)
                .shareSlug(shareSlug)
                .build();
        DayPlan savedPlan = dayPlanRepository.save(plan);

        List<DayPlanItem> itemsToSave = new ArrayList<>(sortedItems.size());
        for (int i = 0; i < sortedItems.size(); i++) {
            DayPlanSaveItemRequest itemReq = sortedItems.get(i);
            itemsToSave.add(DayPlanItem.builder()
                    .planId(savedPlan.getId())
                    .placeId(itemReq.placeId())
                    .slotOrder(itemReq.slotOrder().shortValue())
                    .timeSlot(itemReq.timeSlot())
                    .estimatedCost(resolvedCosts.get(i))
                    .build());
        }
        List<DayPlanItem> savedItems = dayPlanItemRepository.saveAll(itemsToSave);

        String authorDisplayName = resolveAuthorDisplayName(userId);
        return hydratePlanResponse(savedPlan, savedItems, placeById, pricingByPlaceId, authorDisplayName);
    }

    @Transactional(readOnly = true)
    public List<DayPlanResponse> listUserPlans(UUID userId) {
        requireAuthenticated(userId);
        List<DayPlan> plans = dayPlanRepository.findByUserIdOrderByCreatedAtDesc(userId);
        if (plans.isEmpty()) {
            return Collections.emptyList();
        }

        List<UUID> planIds = plans.stream().map(DayPlan::getId).toList();
        List<DayPlanItem> allItems = dayPlanItemRepository.findByPlanIdInOrderByPlanIdAscSlotOrderAsc(planIds);

        Map<UUID, List<DayPlanItem>> itemsByPlanId = new HashMap<>();
        Set<UUID> allPlaceIds = new LinkedHashSet<>();
        for (DayPlanItem item : allItems) {
            itemsByPlanId.computeIfAbsent(item.getPlanId(), k -> new ArrayList<>()).add(item);
            allPlaceIds.add(item.getPlaceId());
        }

        List<PlaceRow> places = placeSpatialRepository.findByIdsWithCoordinates(allPlaceIds, false);
        Map<UUID, PlaceRow> placeById = indexPlaces(places);
        Map<UUID, DayPlanGeneratorService.ResolvedPricing> pricingByPlaceId =
                dayPlanGeneratorService.resolvePricingForPlaces(places);
        String authorDisplayName = resolveAuthorDisplayName(userId);

        List<DayPlanResponse> responses = new ArrayList<>(plans.size());
        for (DayPlan plan : plans) {
            List<DayPlanItem> planItems = itemsByPlanId.getOrDefault(plan.getId(), Collections.emptyList());
            responses.add(hydratePlanResponse(plan, planItems, placeById, pricingByPlaceId, authorDisplayName));
        }
        return responses;
    }

    @Transactional(readOnly = true)
    public DayPlanResponse getUserPlan(UUID userId, UUID planId) {
        requireAuthenticated(userId);
        DayPlan plan = requirePlanOwnedBy(planId, userId);
        return hydrateSinglePlan(plan);
    }

    @Transactional
    public DayPlanResponse swapPlanItem(
            UUID userId,
            UUID planId,
            UUID itemId,
            DayPlanSwapItemRequest request
    ) {
        requireAuthenticated(userId);
        DayPlan plan = requirePlanOwnedBy(planId, userId);

        List<DayPlanItem> items = new ArrayList<>(dayPlanItemRepository.findByPlanIdOrderBySlotOrderAsc(planId));
        int targetIdx = -1;
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i).getId().equals(itemId)) {
                targetIdx = i;
                break;
            }
        }
        if (targetIdx < 0) {
            throw new ResourceNotFoundException("Không tìm thấy điểm dừng trong lịch trình");
        }

        DayPlanItem targetItem = items.get(targetIdx);
        Set<UUID> currentPlaceIds = new LinkedHashSet<>();
        for (DayPlanItem item : items) {
            currentPlaceIds.add(item.getPlaceId());
        }
        List<PlaceRow> currentPlaces = placeSpatialRepository.findByIdsWithCoordinates(currentPlaceIds, false);
        Map<UUID, PlaceRow> currentPlaceById = indexPlaces(currentPlaces);

        UUID anchorPlaceId = targetIdx > 0
                ? items.get(targetIdx - 1).getPlaceId()
                : targetItem.getPlaceId();
        PlaceRow anchorPlace = currentPlaceById.get(anchorPlaceId);
        if (anchorPlace == null) {
            throw new ResourceNotFoundException("Không tìm thấy tọa độ điểm neo để đổi địa điểm");
        }

        Set<UUID> excludeIds = new HashSet<>(currentPlaceIds);
        if (request != null && request.excludePlaceIds() != null) {
            excludeIds.addAll(request.excludePlaceIds());
        }

        double radiusKm = request != null ? request.resolvedRadiusKm() : DayPlanGenerateRequest.DEFAULT_RADIUS_KM;
        int budgetCap = DayPlanGeneratorService.resolveSlotBudgetCap(
                plan.getTotalBudget(),
                items.size(),
                targetItem.getTimeSlot()
        );

        DayPlanItemResponse replacement = dayPlanGeneratorService.findReplacementItem(
                anchorPlace.latitude(),
                anchorPlace.longitude(),
                targetItem.getTimeSlot(),
                budgetCap,
                plan.getMood(),
                radiusKm,
                excludeIds,
                targetItem.getSlotOrder()
        );

        targetItem.setPlaceId(replacement.place().id());
        targetItem.setEstimatedCost(replacement.estimatedCost());
        dayPlanItemRepository.save(targetItem);

        int newEstimatedTotal = items.stream()
                .mapToInt(item -> item.getEstimatedCost() != null ? item.getEstimatedCost() : 0)
                .sum();
        plan.setEstimatedTotal(newEstimatedTotal);
        DayPlan updatedPlan = dayPlanRepository.save(plan);

        return hydrateSinglePlan(updatedPlan, items);
    }

    @Transactional
    public void deleteUserPlan(UUID userId, UUID planId) {
        requireAuthenticated(userId);
        DayPlan plan = requirePlanOwnedBy(planId, userId);
        dayPlanRepository.delete(plan);
    }

    @Transactional(readOnly = true)
    public DayPlanResponse getSharedPlan(String slug) {
        String validSlug = validateSlug(slug);
        DayPlan plan = dayPlanRepository.findByShareSlug(validSlug)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch trình chia sẻ với mã: " + validSlug));
        return hydrateSinglePlan(plan);
    }

    @Transactional
    public DayPlanResponse cloneSharedPlan(UUID userId, String slug) {
        requireAuthenticated(userId);
        String validSlug = validateSlug(slug);
        DayPlan original = dayPlanRepository.findByShareSlug(validSlug)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch trình chia sẻ với mã: " + validSlug));

        List<DayPlanItem> originalItems = dayPlanItemRepository.findByPlanIdOrderBySlotOrderAsc(original.getId());
        String clonedTitle = buildClonedTitle(original.getTitle());
        String newSlug = generateUniqueShareSlug();

        int recomputedTotal = originalItems.stream()
                .mapToInt(item -> item.getEstimatedCost() != null ? item.getEstimatedCost() : 0)
                .sum();

        DayPlan clonedPlan = DayPlan.builder()
                .userId(userId)
                .title(clonedTitle)
                .totalBudget(original.getTotalBudget())
                .estimatedTotal(recomputedTotal)
                .weatherContext(original.getWeatherContext())
                .mood(original.getMood())
                .shareSlug(newSlug)
                .build();
        DayPlan savedClone = dayPlanRepository.save(clonedPlan);

        List<DayPlanItem> clonedItems = new ArrayList<>(originalItems.size());
        for (DayPlanItem origItem : originalItems) {
            clonedItems.add(DayPlanItem.builder()
                    .planId(savedClone.getId())
                    .placeId(origItem.getPlaceId())
                    .slotOrder(origItem.getSlotOrder())
                    .timeSlot(origItem.getTimeSlot())
                    .estimatedCost(origItem.getEstimatedCost())
                    .build());
        }
        List<DayPlanItem> savedItems = dayPlanItemRepository.saveAll(clonedItems);

        return hydrateSinglePlan(savedClone, savedItems);
    }

    private DayPlanResponse hydrateSinglePlan(DayPlan plan) {
        List<DayPlanItem> items = dayPlanItemRepository.findByPlanIdOrderBySlotOrderAsc(plan.getId());
        return hydrateSinglePlan(plan, items);
    }

    private DayPlanResponse hydrateSinglePlan(DayPlan plan, List<DayPlanItem> items) {
        Set<UUID> placeIds = new LinkedHashSet<>();
        for (DayPlanItem item : items) {
            placeIds.add(item.getPlaceId());
        }
        List<PlaceRow> places = placeSpatialRepository.findByIdsWithCoordinates(placeIds, false);
        Map<UUID, PlaceRow> placeById = indexPlaces(places);
        Map<UUID, DayPlanGeneratorService.ResolvedPricing> pricingByPlaceId =
                dayPlanGeneratorService.resolvePricingForPlaces(places);
        String authorDisplayName = resolveAuthorDisplayName(plan.getUserId());
        return hydratePlanResponse(plan, items, placeById, pricingByPlaceId, authorDisplayName);
    }

    private DayPlanResponse hydratePlanResponse(
            DayPlan plan,
            List<DayPlanItem> items,
            Map<UUID, PlaceRow> placeById,
            Map<UUID, DayPlanGeneratorService.ResolvedPricing> pricingByPlaceId,
            String authorDisplayName
    ) {
        List<DayPlanItem> sortedItems = items.stream()
                .sorted(Comparator.comparingInt(item -> item.getSlotOrder() != null ? item.getSlotOrder() : 0))
                .toList();

        List<DayPlanItemResponse> itemResponses = new ArrayList<>(sortedItems.size());
        PlaceRow prevPlace = null;
        double totalDistanceKm = 0.0;

        for (DayPlanItem item : sortedItems) {
            PlaceRow place = placeById.get(item.getPlaceId());
            if (place == null) {
                continue;
            }
            double legDistanceKm = 0.0;
            if (prevPlace != null) {
                legDistanceKm = DayPlanGeneratorService.round2(
                        DayPlanGeneratorService.haversineKm(
                                prevPlace.latitude(), prevPlace.longitude(),
                                place.latitude(), place.longitude()
                        )
                );
                totalDistanceKm = DayPlanGeneratorService.round2(totalDistanceKm + legDistanceKm);
            }
            prevPlace = place;

            int budgetCap = DayPlanGeneratorService.resolveSlotBudgetCap(
                    plan.getTotalBudget(),
                    sortedItems.size(),
                    item.getTimeSlot()
            );

            DayPlanGeneratorService.ResolvedPricing resolved = pricingByPlaceId.get(place.id());
            int savedCost = item.getEstimatedCost() != null
                    ? item.getEstimatedCost()
                    : (resolved != null ? resolved.estimatedCost() : 0);

            DayPlanGeneratorService.ResolvedPricing effectivePricing = resolved != null
                    ? new DayPlanGeneratorService.ResolvedPricing(
                    resolved.entryFee(),
                    resolved.parkingFee(),
                    resolved.avgPrice(),
                    resolved.weekendSurcharge(),
                    savedCost,
                    resolved.priceSource()
            )
                    : new DayPlanGeneratorService.ResolvedPricing(
                    Math.max(0, place.entranceFee()),
                    Math.max(0, place.parkingFee()),
                    Math.max(0, Math.round((place.avgPriceMin() + place.avgPriceMax()) / 2.0f)),
                    0,
                    savedCost,
                    PricingService.TIER_ESTIMATED_DEFAULT
            );

            String reason = "Điểm dừng " + item.getTimeSlot().getLabelVi().toLowerCase()
                    + (legDistanceKm > 0.0 ? String.format(java.util.Locale.US, " · Cách điểm trước %.1f km", legDistanceKm) : "");

            itemResponses.add(DayPlanGeneratorService.toItemResponse(
                    item.getId(),
                    item.getSlotOrder(),
                    item.getTimeSlot(),
                    budgetCap,
                    effectivePricing,
                    legDistanceKm,
                    reason,
                    place
            ));
        }

        int totalBudget = plan.getTotalBudget() != null ? plan.getTotalBudget() : 0;
        int estimatedTotal = plan.getEstimatedTotal() != null ? plan.getEstimatedTotal() : 0;
        boolean overBudget = estimatedTotal > totalBudget;
        int overBudgetAmount = overBudget ? estimatedTotal - totalBudget : 0;
        int remainingBudget = overBudget ? 0 : totalBudget - estimatedTotal;

        return new DayPlanResponse(
                plan.getId(),
                plan.getTitle(),
                totalBudget,
                estimatedTotal,
                remainingBudget,
                overBudget,
                overBudgetAmount,
                totalDistanceKm,
                plan.getWeatherContext(),
                plan.getMood(),
                plan.getShareSlug(),
                authorDisplayName,
                plan.getCreatedAt(),
                plan.getUpdatedAt(),
                itemResponses
        );
    }

    private DayPlan requirePlanOwnedBy(UUID planId, UUID userId) {
        DayPlan plan = dayPlanRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch trình với ID: " + planId));
        if (!plan.getUserId().equals(userId)) {
            throw new AccessDeniedException("Bạn không có quyền truy cập lịch trình này");
        }
        return plan;
    }

    private void requireAuthenticated(UUID userId) {
        if (userId == null) {
            throw new UnauthorizedException("Bạn cần đăng nhập để thực hiện thao tác này");
        }
    }

    private void validateSaveItems(List<DayPlanSaveItemRequest> items) {
        if (items == null || items.isEmpty()) {
            throw new IllegalArgumentException("Lịch trình phải có ít nhất 1 điểm dừng");
        }
        Set<Integer> seenSlotOrders = new HashSet<>();
        for (DayPlanSaveItemRequest item : items) {
            if (item.slotOrder() == null || item.slotOrder() < 1 || item.slotOrder() > 4) {
                throw new IllegalArgumentException("Thứ tự điểm dừng phải từ 1 đến 4");
            }
            if (!seenSlotOrders.add(item.slotOrder())) {
                throw new IllegalArgumentException("Thứ tự điểm dừng (slotOrder) không được trùng lặp");
            }
        }
    }

    private String validateSlug(String slug) {
        if (slug == null || slug.isBlank() || slug.length() > 100 || !SLUG_PATTERN.matcher(slug).matches()) {
            throw new IllegalArgumentException("Mã chia sẻ không hợp lệ");
        }
        return slug;
    }

    private String generateUniqueShareSlug() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder("plan-");
            for (int i = 0; i < SLUG_RANDOM_LENGTH; i++) {
                sb.append(SLUG_ALPHABET.charAt(secureRandom.nextInt(SLUG_ALPHABET.length())));
            }
            String candidate = sb.toString();
            if (!dayPlanRepository.existsByShareSlug(candidate)) {
                return candidate;
            }
        }
        return "plan-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    private String buildClonedTitle(String originalTitle) {
        String safeTitle = originalTitle != null ? originalTitle.trim() : "Lịch trình MoodGo";
        String combined = CLONE_TITLE_PREFIX + safeTitle;
        if (combined.length() <= MAX_TITLE_LENGTH) {
            return combined;
        }
        return combined.substring(0, MAX_TITLE_LENGTH);
    }

    private String resolveAuthorDisplayName(UUID userId) {
        if (userId == null) {
            return DEFAULT_AUTHOR_NAME;
        }
        return userRepository.findById(userId)
                .map(User::getFullName)
                .filter(name -> name != null && !name.isBlank())
                .orElse(DEFAULT_AUTHOR_NAME);
    }

    private Map<UUID, PlaceRow> indexPlaces(List<PlaceRow> places) {
        if (places == null || places.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<UUID, PlaceRow> map = new HashMap<>(places.size());
        for (PlaceRow place : places) {
            map.put(place.id(), place);
        }
        return map;
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
