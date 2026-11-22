package com.cybershield.resource.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "blocked_ip")
@Getter
@Setter
@NoArgsConstructor
public class BlockedIp {
    @Id
    private String ip;
    @Column(nullable = false)
    private boolean blocked;
    @Version
    private long version;

    public BlockedIp(String ip) {
        this.ip = ip;
        this.blocked = false;
    }
}
