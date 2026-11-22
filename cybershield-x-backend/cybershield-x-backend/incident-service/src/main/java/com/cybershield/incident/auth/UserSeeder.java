package com.cybershield.incident.auth;

import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Creates the two demo platform accounts on first start, from environment variables. */
@Component
public class UserSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(UserSeeder.class);
    private final PlatformUserRepository users;
    private final PasswordEncoder encoder;
    private final String adminLogin;
    private final String adminPassword;
    private final String analystLogin;
    private final String analystPassword;

    public UserSeeder(PlatformUserRepository users, PasswordEncoder encoder,
                      @Value("${cybershield.bootstrap.admin-login}") String adminLogin,
                      @Value("${cybershield.bootstrap.admin-password}") String adminPassword,
                      @Value("${cybershield.bootstrap.analyst-login}") String analystLogin,
                      @Value("${cybershield.bootstrap.analyst-password}") String analystPassword) {
        this.users = users;
        this.encoder = encoder;
        this.adminLogin = adminLogin;
        this.adminPassword = adminPassword;
        this.analystLogin = analystLogin;
        this.analystPassword = analystPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seed(adminLogin, adminPassword, "ADMIN");
        seed(analystLogin, analystPassword, "ANALYST");
    }

    private void seed(String login, String password, String role) {
        if (password == null || password.isBlank()) {
            log.warn("No password configured for {}; account not created", login);
            return;
        }
        if (users.findByLogin(login).isEmpty()) {
            users.save(new PlatformUser(UUID.randomUUID(), login, encoder.encode(password), role));
            log.info("Created platform user {} ({})", login, role);
        }
    }
}
