package com.cybershield.simulator.soap;

import java.io.IOException;
import java.net.URI;
import org.springframework.ws.transport.WebServiceConnection;
import org.springframework.ws.transport.http.HttpUrlConnection;
import org.springframework.ws.transport.http.HttpUrlConnectionMessageSender;

/** Adds the shared service token to every outgoing SOAP call. */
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
