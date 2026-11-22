package com.cybershield.resource.domain;

import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "asset")
@Getter
@Setter
@NoArgsConstructor
public class Asset {
    @Id
    private UUID id;
    @Column(nullable = false)
    private String name;
    @Column(name = "resource_name", nullable = false)
    private String resourceName;
    @Column(nullable = false)
    private String criticality;
    @Column(nullable = false)
    private boolean sensitive;
}
