package com.moodgo.places.provider;

import java.util.List;

public interface ExternalPlaceProvider {

    String providerCode();

    boolean isEnabled();

    List<ExternalPlaceCandidate> searchNearby(double latitude, double longitude, double radiusMeters, int maxResults);
}
