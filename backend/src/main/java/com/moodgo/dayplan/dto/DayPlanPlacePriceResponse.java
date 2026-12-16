package com.moodgo.dayplan.dto;

public record DayPlanPlacePriceResponse(
        int entryFee,
        int parkingFee,
        int avgPrice,
        int weekendSurcharge
) {
}
