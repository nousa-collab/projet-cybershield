package com.cybershield.resource.domain;

import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "monitored_account")
@Getter
@Setter
@NoArgsConstructor
public class MonitoredAccount {
    @Id
    private UUID id;
    @Column(nullable = false)
    private String name;
    @Column(nullable = false)
    private String email;
    @Column(nullable = false)
    private boolean privileged;
    @Column(nullable = false)
    private boolean enabled;
    @Version
    private long version;
}
