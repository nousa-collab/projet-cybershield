package com.cybershield.resource.soap;

import com.cybershield.resource.service.ResourceFaultException;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.ws.context.MessageContext;
import org.springframework.ws.server.EndpointExceptionResolver;
import org.springframework.ws.soap.SoapBody;
import org.springframework.ws.soap.SoapMessage;

/** Typed faults: the faultstring starts with the fault type, e.g. "StateConflict: ...". */
@Component
public class SoapFaultResolver implements EndpointExceptionResolver {

    private static final Logger log = LoggerFactory.getLogger(SoapFaultResolver.class);

    @Override
    public boolean resolveException(MessageContext context, Object endpoint, Exception ex) {
        SoapBody body = ((SoapMessage) context.getResponse()).getSoapBody();
        if (ex instanceof ResourceFaultException fault) {
            body.addClientOrSenderFault(fault.getType() + ": " + fault.getMessage(), Locale.ENGLISH);
        } else {
            log.error("SOAP endpoint failure", ex);
            body.addServerOrReceiverFault("Server: internal error", Locale.ENGLISH);
        }
        return true;
    }
}
