package com.cybershield.incident.auth;

import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Platform account (ADMIN or ANALYST). Distinct from the monitored fictional accounts. */
@Entity
@Table(name = "platform_user")
@Getter
@Setter
@NoArgsConstructor
public class PlatformUser {
    @Id
    private UUID id;
    @Column(nullable = false, unique = true)
    private String login;
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;
    @Column(nullable = false)
    private String role;
    @Column(nullable = false)
    private boolean enabled;

    public PlatformUser(UUID id, String login, String passwordHash, String role) {
        this.id = id;
        this.login = login;
        this.passwordHash = passwordHash;
        this.role = role;
        this.enabled = true;
    }
}
