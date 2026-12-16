package com.moodgo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class MoodGoApplication {

    public static void main(String[] args) {
        SpringApplication.run(MoodGoApplication.class, args);
    }
}
