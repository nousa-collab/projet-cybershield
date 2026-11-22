package com.cybershield.incident.grpc;

import io.grpc.CallOptions;
import io.grpc.Channel;
import io.grpc.ClientCall;
import io.grpc.ClientInterceptor;
import io.grpc.ForwardingClientCall;
import io.grpc.Metadata;
import io.grpc.MethodDescriptor;
import net.devh.boot.grpc.client.interceptor.GrpcGlobalClientInterceptor;
import org.springframework.beans.factory.annotation.Value;

/** Adds the shared service token to every outgoing gRPC call. */
@GrpcGlobalClientInterceptor
public class ServiceTokenClientInterceptor implements ClientInterceptor {

    static final Metadata.Key<String> TOKEN_KEY = Metadata.Key.of("x-service-token", Metadata.ASCII_STRING_MARSHALLER);
    private final String token;

    public ServiceTokenClientInterceptor(@Value("${cybershield.service-token}") String token) {
        this.token = token;
    }

    @Override
    public <Req, Resp> ClientCall<Req, Resp> interceptCall(MethodDescriptor<Req, Resp> method,
                                                           CallOptions callOptions, Channel next) {
        return new ForwardingClientCall.SimpleForwardingClientCall<>(next.newCall(method, callOptions)) {
            @Override
            public void start(Listener<Resp> responseListener, Metadata headers) {
                headers.put(TOKEN_KEY, token);
                super.start(responseListener, headers);
            }
        };
    }
}
