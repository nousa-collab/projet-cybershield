package com.cybershield.simulator.repo;

import com.cybershield.simulator.domain.GeneratedEvent;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GeneratedEventRepository extends JpaRepository<GeneratedEvent, Long> {

    @Query("select coalesce(max(g.sequence), 0) from GeneratedEvent g where g.simulationId = :id")
    long maxSequence(@Param("id") UUID id);

    /** Events whose planned emission time has passed, after the given sequence (resumable). */
    @Query("select g from GeneratedEvent g where g.simulationId = :id and g.sequence > :after "
            + "and g.occurredAt <= :now order by g.sequence asc")
    List<GeneratedEvent> findReady(@Param("id") UUID id, @Param("after") long after,
                                   @Param("now") Instant now, Pageable page);

    @Query("select count(g) > 0 from GeneratedEvent g where g.simulationId = :id and g.sequence > :after")
    boolean existsAfter(@Param("id") UUID id, @Param("after") long after);

    /** Stop clears batches generated but not yet emitted. */
    @Modifying
    @Query("delete from GeneratedEvent g where g.simulationId = :id and g.occurredAt > :now")
    int deleteFuture(@Param("id") UUID id, @Param("now") Instant now);
}
