package com.cybershield.incident.resources;

import java.io.IOException;
import java.net.URI;
import org.springframework.ws.transport.WebServiceConnection;
import org.springframework.ws.transport.http.HttpUrlConnection;
import org.springframework.ws.transport.http.HttpUrlConnectionMessageSender;

public class ServiceTokenMessageSender extends HttpUrlConnectionMessageSender {

    private final String token;

    public ServiceTokenMessageSender(String token) {
        this.token = token;
    }

    @Override
    public WebServiceConnection createConnection(URI uri) throws IOException {
        WebServiceConnection connection = super.createConnection(uri);
        if (connection instanceof HttpUrlConnection httpUrlConnection) {
            httpUrlConnection.getConnection().setRequestProperty("X-Service-Token", token);
        }
        return connection;
    }
}
