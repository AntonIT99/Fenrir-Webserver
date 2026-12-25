package com.wolfsnetz.webserver.waterwildlife;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.EncodedResourceResolver;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.time.Duration;

/**
 * Serves the contents of the Water Wildlife field guide, which are large and rarely change.
 *
 * <p>The page asks for each file with a stamp of all contents behind its name, so browsers may keep them. Only guide.json,
 * which holds that stamp, is asked for anew each time. JSON files lie there compressed too, so the Pi need not do it.
 */
@Configuration
@EnableScheduling
@EnableConfigurationProperties(GuideProperties.class)
public class GuideConfiguration implements WebMvcConfigurer
{
    private static final String DATA = "/games/minecraft/water-wildlife/data/";

    private final GuideContents contents;

    public GuideConfiguration(GuideContents contents)
    {
        this.contents = contents;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry)
    {
        register(registry, DATA + "**", CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
        register(registry, DATA + "guide.json*", CacheControl.noCache());
    }

    private void register(ResourceHandlerRegistry registry, String pattern, CacheControl cacheControl)
    {
        registry.addResourceHandler(pattern)
            .addResourceLocations("classpath:/" + GuideContents.BUILT_IN)
            .setCacheControl(cacheControl)
            // Nothing found may be remembered: after an update the same name is another file.
            .resourceChain(false)
            .addResolver(new EncodedResourceResolver())
            .addResolver(new ShownResolver());
    }

    /** Looks in the contents that are shown now, instead of in a fixed place. */
    private class ShownResolver extends PathResourceResolver
    {
        @Override
        protected Resource getResource(String path, Resource builtIn) throws IOException
        {
            Resource location = contents.location();
            return location == null ? null : super.getResource(path, location);
        }
    }
}
