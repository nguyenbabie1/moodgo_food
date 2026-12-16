package com.moodgo.places.dto;

import com.moodgo.places.entity.ContextTag;

public record ContextTagResponse(
        Long id,
        String code,
        String groupType,
        String labelVi
) {
    public static ContextTagResponse from(ContextTag tag) {
        return new ContextTagResponse(
                tag.getId(),
                tag.getCode(),
                tag.getGroupType(),
                tag.getLabelVi()
        );
    }
}
