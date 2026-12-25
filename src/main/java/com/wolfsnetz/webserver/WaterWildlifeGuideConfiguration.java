package com.wolfsnetz.webserver;

import java.time.Duration;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.EncodedResourceResolver;

/**
 * Serves the contents of the Water Wildlife field guide, which are large and rarely change.
 *
 * <p>The page asks for each file with a stamp of all contents behind its name, so browsers may keep them. Only guide.json,
 * which holds that stamp, is asked for anew each time. JSON files lie there compressed too, so the Pi need not do it.
 */
@Configuration
public class WaterWildlifeGuideConfiguration implements WebMvcConfigurer
{
    private static final String DATA = "/games/minecraft/water-wildlife/data/";
    private static final String LOCATION = "classpath:/static" + DATA;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry)
    {
        register(registry, DATA + "**", CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
        register(registry, DATA + "guide.json*", CacheControl.noCache());
    }

    private static void register(ResourceHandlerRegistry registry, String pattern, CacheControl cacheControl)
    {
        registry.addResourceHandler(pattern)
            .addResourceLocations(LOCATION)
            .setCacheControl(cacheControl)
            .resourceChain(true)
            .addResolver(new EncodedResourceResolver());
    }
}
