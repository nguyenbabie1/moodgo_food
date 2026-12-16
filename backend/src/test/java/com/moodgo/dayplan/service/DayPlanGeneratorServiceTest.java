package com.moodgo.dayplan.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.dayplan.dto.DayPlanDraftResponse;
import com.moodgo.dayplan.dto.DayPlanGenerateRequest;
import com.moodgo.dayplan.dto.DayPlanItemResponse;
import com.moodgo.dayplan.dto.DayPlanSwapPreviewRequest;
import com.moodgo.dayplan.entity.DayPlanTimeSlot;
import com.moodgo.places.dto.PlaceTagDto;
import com.moodgo.places.repository.PlaceRow;
import com.moodgo.places.repository.PlaceSpatialRepository;
import com.moodgo.pricing.entity.PlacePriceUpdate;
import com.moodgo.pricing.repository.PlacePriceUpdateRepository;
import com.moodgo.pricing.service.PricingService;
import com.moodgo.weather.dto.WeatherResponse;
import com.moodgo.weather.service.WeatherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DayPlanGeneratorServiceTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-05-01T08:00:00Z");

    @Mock
    private PlaceSpatialRepository placeSpatialRepository;

    @Mock
    private PlacePriceUpdateRepository placePriceUpdateRepository;

    @Mock
    private WeatherService weatherService;

    private DayPlanGeneratorService generatorService;

    @BeforeEach
    void setUp() {
        generatorService = new DayPlanGeneratorService(
                placeSpatialRepository,
                placePriceUpdateRepository,
                weatherService,
                Clock.fixed(FIXED_NOW, ZoneOffset.UTC)
        );
    }

    @Test
    void buildSlotSpecs_allocatesBudgetCorrectlyFor4StopsAnd3Stops() {
        List<DayPlanGeneratorService.SlotSpec> fourStops = DayPlanGeneratorService.buildSlotSpecs(4, 1_000_000);
        assertEquals(4, fourStops.size());
        assertEquals(DayPlanTimeSlot.MORNING, fourStops.get(0).timeSlot());
        assertEquals(200_000, fourStops.get(0).budgetCap());
        assertEquals(DayPlanTimeSlot.LUNCH, fourStops.get(1).timeSlot());
        assertEquals(300_000, fourStops.get(1).budgetCap());
        assertEquals(DayPlanTimeSlot.AFTERNOON, fourStops.get(2).timeSlot());
        assertEquals(200_000, fourStops.get(2).budgetCap());
        assertEquals(DayPlanTimeSlot.EVENING, fourStops.get(3).timeSlot());
        assertEquals(300_000, fourStops.get(3).budgetCap());

        List<DayPlanGeneratorService.SlotSpec> threeStops = DayPlanGeneratorService.buildSlotSpecs(3, 1_000_000);
        assertEquals(3, threeStops.size());
        assertEquals(DayPlanTimeSlot.MORNING, threeStops.get(0).timeSlot());
        assertEquals(250_000, threeStops.get(0).budgetCap());
        assertEquals(DayPlanTimeSlot.LUNCH, threeStops.get(1).timeSlot());
        assertEquals(400_000, threeStops.get(1).budgetCap());
        assertEquals(DayPlanTimeSlot.AFTERNOON, threeStops.get(2).timeSlot());
        assertEquals(350_000, threeStops.get(2).budgetCap());
    }

    @Test
    void generateDraft_chainsNearestNeighborsWithoutDuplicatePlacesAndUsesCommunityMedian() {
        double userLat = 21.0285;
        double userLng = 105.8542;

        PlaceRow morningCafe = place("Cà phê Sáng", "DRINK", 21.0290, 105.8545, 45_000, 55_000, 0, 5_000, "4.70");
        PlaceRow lunchNear = place("Bún Chả Gần", "FOOD", 21.0293, 105.8548, 100_000, 120_000, 0, 5_000, "4.70");
        PlaceRow lunchFar = place("Phở Xa", "FOOD", 21.0700, 105.8100, 100_000, 120_000, 0, 5_000, "4.75");
        PlaceRow afternoonScenic = place("Hồ Gươm Chill", "SCENIC", 21.0310, 105.8555, 30_000, 50_000, 20_000, 5_000, "4.80");
        PlaceRow eveningFood = place("Lẩu Tối Ấm Cúng", "FOOD", 21.0390, 105.8620, 130_000, 150_000, 0, 10_000, "4.65");

        when(weatherService.getCurrentWeather(userLat, userLng)).thenReturn(weather("cool"));
        when(placeSpatialRepository.findNearby(anyDouble(), anyDouble(), anyDouble(), any(), any(), anyInt()))
                .thenReturn(List.of(morningCafe, lunchNear, lunchFar, afternoonScenic, eveningFood));
        when(placeSpatialRepository.findTagsByPlaceIds(any())).thenReturn(Map.of(
                morningCafe.id(), List.of(new PlaceTagDto("chill", "MOOD", "Thư giãn", BigDecimal.ONE)),
                lunchNear.id(), List.of(new PlaceTagDto("chill", "MOOD", "Thư giãn", BigDecimal.ONE)),
                afternoonScenic.id(), List.of(new PlaceTagDto("cool", "WEATHER", "Mát mẻ", BigDecimal.ONE)),
                eveningFood.id(), List.of(new PlaceTagDto("chill", "MOOD", "Thư giãn", BigDecimal.ONE))
        ));
        when(placePriceUpdateRepository.findByPlaceIdInAndCreatedAtAfterOrderByCreatedAtDesc(any(), any()))
                .thenReturn(List.of(
                        PlacePriceUpdate.builder()
                                .placeId(morningCafe.id())
                                .entranceFee(0)
                                .parkingFee(5_000)
                                .avgSpendPerPerson(55_000)
                                .weekendSurcharge(10_000)
                                .createdAt(FIXED_NOW.minusSeconds(3600))
                                .build()
                ));

        DayPlanGenerateRequest req = new DayPlanGenerateRequest(userLat, userLng, 500_000, "relax", 4, 5.0);
        DayPlanDraftResponse draft = generatorService.generateDraft(req);

        assertEquals(4, draft.items().size());
        assertEquals("chill", draft.mood());
        assertEquals("cool", draft.weatherContext());
        assertFalse(draft.overBudget());
        assertEquals(0, draft.overBudgetAmount());
        assertEquals(500_000 - draft.estimatedTotal(), draft.remainingBudget());

        // Verify no duplicate places
        Set<UUID> uniquePlaceIds = new HashSet<>();
        for (DayPlanItemResponse item : draft.items()) {
            assertTrue(uniquePlaceIds.add(item.place().id()), "Duplicate place found in day plan");
        }

        // Verify nearest-neighbor chose lunchNear instead of lunchFar
        assertEquals(lunchNear.id(), draft.items().get(1).place().id());

        // Verify community median pricing was applied to morningCafe
        assertEquals(PricingService.TIER_COMMUNITY_MEDIAN, draft.items().get(0).priceSource());
        assertEquals(60_000, draft.items().get(0).estimatedCost());
        assertEquals(10_000, draft.items().get(0).place().price().weekendSurcharge());
    }

    @Test
    void generateDraft_detectsOverBudgetWhenStrictBudgetCapIsRelaxed() {
        double userLat = 21.0285;
        double userLng = 105.8542;

        PlaceRow p1 = place("Cafe Cao Cấp", "DRINK", 21.0290, 105.8545, 90_000, 110_000, 0, 10_000, "4.60");
        PlaceRow p2 = place("Nhà Hàng Trưa", "FOOD", 21.0300, 105.8550, 180_000, 220_000, 0, 10_000, "4.70");
        PlaceRow p3 = place("Trà Chiều View Hồ", "DRINK", 21.0310, 105.8555, 110_000, 130_000, 0, 10_000, "4.80");

        when(weatherService.getCurrentWeather(userLat, userLng)).thenReturn(weather("sunny"));
        when(placeSpatialRepository.findNearby(anyDouble(), anyDouble(), anyDouble(), any(), any(), anyInt()))
                .thenReturn(List.of(p1, p2, p3));
        when(placeSpatialRepository.findTagsByPlaceIds(any())).thenReturn(Collections.emptyMap());
        when(placePriceUpdateRepository.findByPlaceIdInAndCreatedAtAfterOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Collections.emptyList());

        DayPlanGenerateRequest req = new DayPlanGenerateRequest(userLat, userLng, 200_000, null, 3, 5.0);
        DayPlanDraftResponse draft = generatorService.generateDraft(req);

        assertEquals(3, draft.items().size());
        assertTrue(draft.overBudget());
        assertEquals(draft.estimatedTotal() - 200_000, draft.overBudgetAmount());
        assertEquals(0, draft.remainingBudget());
    }

    @Test
    void previewSwap_excludesCurrentPlacesAndThrows404MessageWhenExhausted() {
        double anchorLat = 21.0285;
        double anchorLng = 105.8542;

        PlaceRow current = place("Quán Hiện Tại", "FOOD", 21.0290, 105.8545, 60_000, 80_000, 0, 5_000, "4.80");
        PlaceRow replacement = place("Quán Thay Thế", "FOOD", 21.0295, 105.8550, 65_000, 75_000, 0, 5_000, "4.50");

        when(weatherService.getCurrentWeather(anchorLat, anchorLng)).thenReturn(weather("cool"));
        when(placeSpatialRepository.findNearby(anyDouble(), anyDouble(), anyDouble(), any(), any(), anyInt()))
                .thenReturn(List.of(current, replacement));
        when(placeSpatialRepository.findTagsByPlaceIds(any())).thenReturn(Collections.emptyMap());
        when(placePriceUpdateRepository.findByPlaceIdInAndCreatedAtAfterOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Collections.emptyList());

        DayPlanSwapPreviewRequest swapReq = new DayPlanSwapPreviewRequest(
                anchorLat, anchorLng, DayPlanTimeSlot.LUNCH, 120_000, "chill", 5.0, List.of(current.id())
        );
        DayPlanItemResponse swapped = generatorService.previewSwap(swapReq);
        assertEquals(replacement.id(), swapped.place().id());
        assertNotEquals(current.id(), swapped.place().id());

        // When all candidates are excluded, throw 404 with exact Vietnamese message
        DayPlanSwapPreviewRequest exhaustedReq = new DayPlanSwapPreviewRequest(
                anchorLat, anchorLng, DayPlanTimeSlot.LUNCH, 120_000, "chill", 5.0,
                List.of(current.id(), replacement.id())
        );
        ResourceNotFoundException ex = assertThrows(
                ResourceNotFoundException.class,
                () -> generatorService.previewSwap(exhaustedReq)
        );
        assertEquals(DayPlanGeneratorService.NO_SWAP_CANDIDATE_MESSAGE, ex.getMessage());
    }

    private PlaceRow place(
            String name,
            String category,
            double lat,
            double lng,
            int minPrice,
            int maxPrice,
            int entranceFee,
            int parkingFee,
            String rating
    ) {
        return new PlaceRow(
                UUID.randomUUID(),
                name,
                category,
                lat,
                lng,
                0.5,
                "123 Hoàn Kiếm, Hà Nội",
                "Hoàn Kiếm",
                Map.of("open", "07:00", "close", "22:00"),
                minPrice,
                maxPrice,
                entranceFee,
                parkingFee,
                "https://maps.google.com/?q=test",
                "places/test.jpg",
                new BigDecimal(rating),
                20,
                "ACTIVE"
        );
    }

    private WeatherResponse weather(String bucket) {
        return new WeatherResponse(
                21.0285, 105.8542, "21.02:105.86",
                24.0, 70, 0, "CLEAR", "Trời quang", bucket, "cool",
                "MORNING", "Buổi sáng", "Hint", false, false, FIXED_NOW
        );
    }
}
