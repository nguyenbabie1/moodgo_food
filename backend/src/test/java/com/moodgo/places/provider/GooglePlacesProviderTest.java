package com.moodgo.places.provider;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class GooglePlacesProviderTest {

    @Test
    void isValidPhotoNameShouldAcceptGoogleResourceNameAndBlockSsrfAttempts() {
        assertThat(GooglePlacesProvider.isValidPhotoName(
                "places/ChIJN1t_tDeuEmsRUsoyG83frY4/photos/AUc7tX12345_abc-DEF"
        )).isTrue();
        assertThat(GooglePlacesProvider.isValidPhotoName(
                "places/ChIJN1t_tDeuEmsRUsoyG83frY4/photos/" + "AelY_Ct901234567890".repeat(30)
        )).isTrue();

        assertThat(GooglePlacesProvider.isValidPhotoName("../secret")).isFalse();
        assertThat(GooglePlacesProvider.isValidPhotoName("https://evil.com/x")).isFalse();
        assertThat(GooglePlacesProvider.isValidPhotoName("places/abc/photos/xyz?key=123")).isFalse();
        assertThat(GooglePlacesProvider.isValidPhotoName("places/abc/photos/../../etc/passwd")).isFalse();
        assertThat(GooglePlacesProvider.isValidPhotoName(null)).isFalse();
    }

    @Test
    void isAllowedGooglePhotoUriShouldOnlyAllowGoogleHttpsHosts() {
        assertThat(GooglePlacesProvider.isAllowedGooglePhotoUri(
                "https://lh3.googleusercontent.com/places/ANXAkq12345=s800"
        )).isTrue();
        assertThat(GooglePlacesProvider.isAllowedGooglePhotoUri(
                "https://places.googleapis.com/v1/places/abc/photos/xyz/media"
        )).isTrue();

        assertThat(GooglePlacesProvider.isAllowedGooglePhotoUri("http://lh3.googleusercontent.com/a")).isFalse();
        assertThat(GooglePlacesProvider.isAllowedGooglePhotoUri("https://169.254.169.254/latest/meta-data")).isFalse();
        assertThat(GooglePlacesProvider.isAllowedGooglePhotoUri("https://evil.com/googleusercontent.com")).isFalse();
    }
}
