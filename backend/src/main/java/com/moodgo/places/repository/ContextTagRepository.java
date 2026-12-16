package com.moodgo.places.repository;

import com.moodgo.places.entity.ContextTag;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ContextTagRepository extends JpaRepository<ContextTag, Long> {

    List<ContextTag> findAllByOrderByGroupTypeAscIdAsc();
}
