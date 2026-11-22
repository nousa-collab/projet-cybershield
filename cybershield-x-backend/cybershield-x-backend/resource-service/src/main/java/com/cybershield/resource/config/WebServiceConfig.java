package com.cybershield.resource.config;

import java.util.List;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.oxm.jaxb.Jaxb2Marshaller;
import org.springframework.ws.config.annotation.EnableWs;
import org.springframework.ws.config.annotation.WsConfigurer;
import org.springframework.ws.server.EndpointInterceptor;
import org.springframework.ws.soap.server.endpoint.interceptor.PayloadValidatingInterceptor;
import org.springframework.ws.transport.http.MessageDispatcherServlet;
import org.springframework.ws.wsdl.wsdl11.DefaultWsdl11Definition;
import org.springframework.xml.xsd.SimpleXsdSchema;
import org.springframework.xml.xsd.XsdSchema;

@EnableWs
@Configuration
public class WebServiceConfig implements WsConfigurer {

    public static final String NS = "http://cybershield.example/resources/v1";

    @Bean
    public ServletRegistrationBean<MessageDispatcherServlet> messageDispatcherServlet(ApplicationContext ctx) {
        MessageDispatcherServlet servlet = new MessageDispatcherServlet();
        servlet.setApplicationContext(ctx);
        servlet.setTransformWsdlLocations(true);
        return new ServletRegistrationBean<>(servlet, "/ws/*");
    }

    @Bean
    public XsdSchema resourcesSchema() {
        return new SimpleXsdSchema(new ClassPathResource("xsd/resources.xsd"));
    }

    /** Published WSDL generated from the XSD: GET /ws/resources.wsdl */
    @Bean
    public DefaultWsdl11Definition resources(XsdSchema resourcesSchema) {
        DefaultWsdl11Definition definition = new DefaultWsdl11Definition();
        definition.setPortTypeName("ResourcesPort");
        definition.setLocationUri("/ws/");
        definition.setTargetNamespace(NS);
        definition.setSchema(resourcesSchema);
        return definition;
    }

    @Bean
    public Jaxb2Marshaller marshaller() {
        Jaxb2Marshaller marshaller = new Jaxb2Marshaller();
        marshaller.setContextPath("com.cybershield.soap.gen");
        return marshaller;
    }

    @Override
    public void addInterceptors(List<EndpointInterceptor> interceptors) {
        PayloadValidatingInterceptor validator = new PayloadValidatingInterceptor();
        validator.setSchema(new ClassPathResource("xsd/resources.xsd"));
        validator.setValidateRequest(true);
        validator.setValidateResponse(false);
        interceptors.add(validator);
    }

    @Override
    public void addArgumentResolvers(List<org.springframework.ws.server.endpoint.adapter.method.MethodArgumentResolver> argumentResolvers) {
    }

    @Override
    public void addReturnValueHandlers(List<org.springframework.ws.server.endpoint.adapter.method.MethodReturnValueHandler> returnValueHandlers) {
    }
}
