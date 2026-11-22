package com.cybershield.simulator.grpc;

import io.grpc.Metadata;
import io.grpc.ServerCall;
import io.grpc.ServerCallHandler;
import io.grpc.ServerInterceptor;
import io.grpc.Status;
import net.devh.boot.grpc.server.interceptor.GrpcGlobalServerInterceptor;
import org.springframework.beans.factory.annotation.Value;

/** Rejects calls that do not carry the shared service token (metadata key x-service-token). */
@GrpcGlobalServerInterceptor
public class ServiceTokenServerInterceptor implements ServerInterceptor {

    static final Metadata.Key<String> TOKEN_KEY = Metadata.Key.of("x-service-token", Metadata.ASCII_STRING_MARSHALLER);
    private final String token;

    public ServiceTokenServerInterceptor(@Value("${cybershield.service-token}") String token) {
        this.token = token;
    }

    @Override
    public <Req, Resp> ServerCall.Listener<Req> interceptCall(ServerCall<Req, Resp> call, Metadata headers,
                                                              ServerCallHandler<Req, Resp> next) {
        if (!token.equals(headers.get(TOKEN_KEY))) {
            call.close(Status.UNAUTHENTICATED.withDescription("invalid service token"), new Metadata());
            return new ServerCall.Listener<>() {};
        }
        return next.startCall(call, headers);
    }
}
