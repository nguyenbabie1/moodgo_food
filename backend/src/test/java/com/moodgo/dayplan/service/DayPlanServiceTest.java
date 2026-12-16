package com.moodgo.dayplan.service;

import com.moodgo.auth.entity.Role;
import com.moodgo.auth.entity.User;
import com.moodgo.auth.repository.UserRepository;
import com.moodgo.dayplan.dto.DayPlanItemResponse;
import com.moodgo.dayplan.dto.DayPlanPlacePriceResponse;
import com.moodgo.dayplan.dto.DayPlanPlaceResponse;
import com.moodgo.dayplan.dto.DayPlanResponse;
import com.moodgo.dayplan.dto.DayPlanSaveItemRequest;
import com.moodgo.dayplan.dto.DayPlanSaveRequest;
import com.moodgo.dayplan.dto.DayPlanSwapItemRequest;
import com.moodgo.dayplan.entity.DayPlan;
import com.moodgo.dayplan.entity.DayPlanItem;
import com.moodgo.dayplan.entity.DayPlanTimeSlot;
import com.moodgo.dayplan.repository.DayPlanItemRepository;
import com.moodgo.dayplan.repository.DayPlanRepository;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import com.moodgo.pricing.service.PricingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DayPlanServiceTest {

    @Mock
    private DayPlanRepository dayPlanRepository;

    @Mock
    private DayPlanItemRepository dayPlanItemRepository;

    @Mock
    private PlaceSpatialRepository placeSpatialRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private DayPlanGeneratorService dayPlanGeneratorService;

    private DayPlanService dayPlanService;

    @BeforeEach
    void setUp() {
        dayPlanService = new DayPlanService(
                dayPlanRepository,
                dayPlanItemRepository,
                placeSpatialRepository,
                userRepository,
                dayPlanGeneratorService
        );
    }

    @Test
    void savePlan_recomputesEstimatedTotalAndGeneratesUrlSafeSlug() {
        UUID userId = UUID.randomUUID();
        PlaceRow place1 = place("Cafe Sáng", "DRINK", 21.0285, 105.8542, 50_000);
        PlaceRow place2 = place("Bún Chả Trưa", "FOOD", 21.0300, 105.8550, 90_000);

        when(placeSpatialRepository.findByIdsWithCoordinates(any(), eq(true)))
                .thenReturn(List.of(place1, place2));
        when(dayPlanGeneratorService.resolvePricingForPlaces(any())).thenReturn(Map.of(
                place1.id(), pricing(50_000),
                place2.id(), pricing(90_000)
        ));
        when(dayPlanRepository.existsByShareSlug(any())).thenReturn(false);
        when(dayPlanRepository.save(any(DayPlan.class))).thenAnswer(inv -> {
            DayPlan p = inv.getArgument(0);
            p.setId(UUID.randomUUID());
            p.setCreatedAt(Instant.now());
            p.setUpdatedAt(Instant.now());
            return p;
        });
        when(dayPlanItemRepository.saveAll(any())).thenAnswer(inv -> {
            List<DayPlanItem> items = inv.getArgument(0);
            items.forEach(i -> i.setId(UUID.randomUUID()));
            return items;
        });
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "secret@example.com", "Minh Anh")));

        DayPlanSaveRequest req = new DayPlanSaveRequest(
                "Ngày cuối tuần ở Hoàn Kiếm",
                300_000,
                "cool",
                "relax",
                List.of(
                        new DayPlanSaveItemRequest(place1.id(), 1, DayPlanTimeSlot.MORNING, 55_000),
                        new DayPlanSaveItemRequest(place2.id(), 2, DayPlanTimeSlot.LUNCH, 95_000)
                )
        );

        DayPlanResponse response = dayPlanService.savePlan(userId, req);

        assertEquals(150_000, response.estimatedTotal());
        assertEquals(150_000, response.remainingBudget());
        assertEquals("chill", response.mood());
        assertEquals("Minh Anh", response.authorDisplayName());
        assertNotNull(response.shareSlug());
        assertTrue(DayPlanService.SLUG_PATTERN.matcher(response.shareSlug()).matches());
        assertEquals(2, response.items().size());
    }

    @Test
    void getUserPlan_andDeleteUserPlan_rejectNonOwnerWithAccessDenied() {
        UUID ownerId = UUID.randomUUID();
        UUID attackerId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();

        DayPlan plan = DayPlan.builder()
                .id(planId)
                .userId(ownerId)
                .title("Private Plan")
                .totalBudget(400_000)
                .estimatedTotal(350_000)
                .shareSlug("plan-abc1234567")
                .build();

        when(dayPlanRepository.findById(planId)).thenReturn(Optional.of(plan));

        assertThrows(AccessDeniedException.class, () -> dayPlanService.getUserPlan(attackerId, planId));
        assertThrows(AccessDeniedException.class, () -> dayPlanService.deleteUserPlan(attackerId, planId));
        assertThrows(AccessDeniedException.class, () -> dayPlanService.swapPlanItem(attackerId, planId, UUID.randomUUID(), null));
    }

    @Test
    void swapPlanItem_updatesPlaceAndRecomputesPlanEstimatedTotal() {
        UUID ownerId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        UUID item1Id = UUID.randomUUID();
        UUID item2Id = UUID.randomUUID();

        PlaceRow place1 = place("Cafe Sáng", "DRINK", 21.0285, 105.8542, 50_000);
        PlaceRow oldPlace2 = place("Quán Cũ", "FOOD", 21.0300, 105.8550, 100_000);
        PlaceRow newPlace2 = place("Quán Mới", "FOOD", 21.0305, 105.8552, 130_000);

        DayPlan plan = DayPlan.builder()
                .id(planId)
                .userId(ownerId)
                .title("My Plan")
                .totalBudget(500_000)
                .estimatedTotal(150_000)
                .mood("chill")
                .shareSlug("plan-1234567890")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        DayPlanItem item1 = DayPlanItem.builder()
                .id(item1Id).planId(planId).placeId(place1.id())
                .slotOrder((short) 1).timeSlot(DayPlanTimeSlot.MORNING).estimatedCost(50_000).build();
        DayPlanItem item2 = DayPlanItem.builder()
                .id(item2Id).planId(planId).placeId(oldPlace2.id())
                .slotOrder((short) 2).timeSlot(DayPlanTimeSlot.LUNCH).estimatedCost(100_000).build();

        DayPlanItemResponse replacement = new DayPlanItemResponse(
                null, 2, DayPlanTimeSlot.LUNCH, "Buổi trưa", 200_000, 130_000,
                PricingService.TIER_ESTIMATED_DEFAULT, 0.25, "Gợi ý mới",
                new DayPlanPlaceResponse(
                        newPlace2.id(), newPlace2.name(), newPlace2.category(), newPlace2.address(),
                        newPlace2.latitude(), newPlace2.longitude(), newPlace2.avgRating(),
                        null, null, Map.of(), new DayPlanPlacePriceResponse(0, 5_000, 125_000, 0)
                )
        );

        when(dayPlanRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(dayPlanItemRepository.findByPlanIdOrderBySlotOrderAsc(planId)).thenReturn(List.of(item1, item2));
        when(placeSpatialRepository.findByIdsWithCoordinates(any(), anyBoolean()))
                .thenReturn(List.of(place1, oldPlace2))
                .thenReturn(List.of(place1, newPlace2));
        when(dayPlanGeneratorService.findReplacementItem(
                anyDouble(), anyDouble(), eq(DayPlanTimeSlot.LUNCH), anyInt(), eq("chill"), anyDouble(), any(), eq(2)
        )).thenReturn(replacement);
        when(dayPlanRepository.save(any(DayPlan.class))).thenAnswer(inv -> inv.getArgument(0));
        when(dayPlanGeneratorService.resolvePricingForPlaces(any())).thenReturn(Map.of(
                place1.id(), pricing(50_000),
                newPlace2.id(), pricing(130_000)
        ));
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(user(ownerId, "owner@example.com", "Lan Chi")));

        DayPlanResponse updated = dayPlanService.swapPlanItem(
                ownerId, planId, item2Id, new DayPlanSwapItemRequest(5.0, null)
        );

        assertEquals(180_000, updated.estimatedTotal());
        assertEquals(newPlace2.id(), updated.items().get(1).place().id());
        assertEquals(130_000, updated.items().get(1).estimatedCost());
        verify(dayPlanItemRepository).save(item2);
    }

    @Test
    void getSharedPlan_returnsAuthorDisplayNameWithoutPiiAndRejectsInvalidSlug() {
        UUID ownerId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        PlaceRow place1 = place("Cafe Sáng", "DRINK", 21.0285, 105.8542, 50_000);

        DayPlan plan = DayPlan.builder()
                .id(planId)
                .userId(ownerId)
                .title("Lịch trình Hồ Tây")
                .totalBudget(300_000)
                .estimatedTotal(50_000)
                .shareSlug("plan-hotay2026")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        DayPlanItem item1 = DayPlanItem.builder()
                .id(UUID.randomUUID()).planId(planId).placeId(place1.id())
                .slotOrder((short) 1).timeSlot(DayPlanTimeSlot.MORNING).estimatedCost(50_000).build();

        when(dayPlanRepository.findByShareSlug("plan-hotay2026")).thenReturn(Optional.of(plan));
        when(dayPlanItemRepository.findByPlanIdOrderBySlotOrderAsc(planId)).thenReturn(List.of(item1));
        when(placeSpatialRepository.findByIdsWithCoordinates(any(), eq(false))).thenReturn(List.of(place1));
        when(dayPlanGeneratorService.resolvePricingForPlaces(any())).thenReturn(Map.of(place1.id(), pricing(50_000)));
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(user(ownerId, "private.email@moodgo.vn", "Nguyễn An")));

        DayPlanResponse shared = dayPlanService.getSharedPlan("plan-hotay2026");
        assertEquals("Nguyễn An", shared.authorDisplayName());
        assertEquals("plan-hotay2026", shared.shareSlug());

        assertThrows(IllegalArgumentException.class, () -> dayPlanService.getSharedPlan("INVALID_SLUG!"));
        assertThrows(IllegalArgumentException.class, () -> dayPlanService.getSharedPlan("../etc/passwd"));
    }

    @Test
    void cloneSharedPlan_clonesToCurrentUserWithNewSlugAndPrefixedTitleMax160() {
        UUID originalOwnerId = UUID.randomUUID();
        UUID clonerId = UUID.randomUUID();
        UUID originalPlanId = UUID.randomUUID();
        PlaceRow place1 = place("Cafe Sáng", "DRINK", 21.0285, 105.8542, 50_000);

        String longTitle = "A".repeat(158);
        DayPlan original = DayPlan.builder()
                .id(originalPlanId)
                .userId(originalOwnerId)
                .title(longTitle)
                .totalBudget(400_000)
                .estimatedTotal(50_000)
                .weatherContext("sunny")
                .mood("chill")
                .shareSlug("plan-original01")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        DayPlanItem origItem = DayPlanItem.builder()
                .id(UUID.randomUUID()).planId(originalPlanId).placeId(place1.id())
                .slotOrder((short) 1).timeSlot(DayPlanTimeSlot.MORNING).estimatedCost(50_000).build();

        when(dayPlanRepository.findByShareSlug("plan-original01")).thenReturn(Optional.of(original));
        when(dayPlanItemRepository.findByPlanIdOrderBySlotOrderAsc(originalPlanId)).thenReturn(List.of(origItem));
        when(dayPlanRepository.existsByShareSlug(any())).thenReturn(false);
        when(dayPlanRepository.save(any(DayPlan.class))).thenAnswer(inv -> {
            DayPlan saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            saved.setCreatedAt(Instant.now());
            saved.setUpdatedAt(Instant.now());
            return saved;
        });
        when(dayPlanItemRepository.saveAll(any())).thenAnswer(inv -> {
            List<DayPlanItem> items = inv.getArgument(0);
            items.forEach(i -> i.setId(UUID.randomUUID()));
            return items;
        });
        when(placeSpatialRepository.findByIdsWithCoordinates(any(), eq(false))).thenReturn(List.of(place1));
        when(dayPlanGeneratorService.resolvePricingForPlaces(any())).thenReturn(Map.of(place1.id(), pricing(50_000)));
        when(userRepository.findById(clonerId)).thenReturn(Optional.of(user(clonerId, "cloner@moodgo.vn", "Trần Bình")));

        DayPlanResponse cloned = dayPlanService.cloneSharedPlan(clonerId, "plan-original01");

        ArgumentCaptor<DayPlan> savedCaptor = ArgumentCaptor.forClass(DayPlan.class);
        verify(dayPlanRepository).save(savedCaptor.capture());
        assertEquals(clonerId, savedCaptor.getValue().getUserId());
        assertTrue(cloned.title().startsWith("(Bản sao) "));
        assertEquals(160, cloned.title().length());
        assertNotEquals("plan-original01", cloned.shareSlug());
        assertEquals("Trần Bình", cloned.authorDisplayName());
        assertEquals(1, cloned.items().size());
    }

    private PlaceRow place(String name, String category, double lat, double lng, int avgPrice) {
        return new PlaceRow(
                UUID.randomUUID(),
                name,
                category,
                lat,
                lng,
                0.5,
                "10 Tràng Tiền, Hà Nội",
                "Hoàn Kiếm",
                Map.of("open", "07:00", "close", "22:00"),
                avgPrice,
                avgPrice,
                0,
                0,
                "https://maps.google.com/?q=test",
                null,
                new BigDecimal("4.60"),
                15,
                "ACTIVE"
        );
    }

    private DayPlanGeneratorService.ResolvedPricing pricing(int cost) {
        return new DayPlanGeneratorService.ResolvedPricing(
                0, 0, cost, 0, cost, PricingService.TIER_ESTIMATED_DEFAULT
        );
    }

    private User user(UUID id, String email, String fullName) {
        return User.builder()
                .id(id)
                .email(email)
                .passwordHash("hashed")
                .fullName(fullName)
                .role(Role.USER)
                .build();
    }
}
