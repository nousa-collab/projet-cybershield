package com.cybershield.incident.config;

import com.cybershield.incident.resources.ServiceTokenMessageSender;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.oxm.jaxb.Jaxb2Marshaller;
import org.springframework.ws.client.core.WebServiceTemplate;

@Configuration
public class WebServiceClientConfig {

    @Bean
    public Jaxb2Marshaller soapMarshaller() {
        Jaxb2Marshaller marshaller = new Jaxb2Marshaller();
        marshaller.setContextPath("com.cybershield.soap.gen");
        return marshaller;
    }

    @Bean
    public WebServiceTemplate webServiceTemplate(Jaxb2Marshaller soapMarshaller,
                                                 @Value("${cybershield.resources.url}") String url,
                                                 @Value("${cybershield.service-token}") String token,
                                                 @Value("${cybershield.resources.connect-timeout}") Duration connect,
                                                 @Value("${cybershield.resources.read-timeout}") Duration read) {
        ServiceTokenMessageSender sender = new ServiceTokenMessageSender(token);
        sender.setConnectionTimeout(connect);
        sender.setReadTimeout(read);
        WebServiceTemplate template = new WebServiceTemplate();
        template.setMarshaller(soapMarshaller);
        template.setUnmarshaller(soapMarshaller);
        template.setDefaultUri(url);
        template.setMessageSender(sender);
        return template;
    }
}
