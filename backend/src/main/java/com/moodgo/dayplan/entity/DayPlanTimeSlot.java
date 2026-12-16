package com.moodgo.dayplan.entity;

public enum DayPlanTimeSlot {
    MORNING("Buổi sáng"),
    LUNCH("Buổi trưa"),
    AFTERNOON("Buổi chiều"),
    EVENING("Buổi tối");

    private final String labelVi;

    DayPlanTimeSlot(String labelVi) {
        this.labelVi = labelVi;
    }

    public String getLabelVi() {
        return labelVi;
    }
}
