package com.cybershield.incident.auth;

import com.cybershield.incident.api.Dtos.LoginResponse;
import com.cybershield.incident.api.Dtos.UserView;
import com.cybershield.incident.common.ApiException;
import com.cybershield.incident.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final PlatformUserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public AuthService(PlatformUserRepository users, PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    public LoginResponse login(String login, String password) {
        PlatformUser user = users.findByLogin(login)
                .filter(PlatformUser::isEnabled)
                .filter(u -> encoder.matches(password, u.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Identifiants invalides."));
        JwtService.IssuedToken token = jwt.issue(user.getId(), user.getLogin(), user.getRole());
        return new LoginResponse(new UserView(user.getId().toString(), user.getLogin(), user.getRole()),
                token.token(), token.expiresAt());
    }
}
