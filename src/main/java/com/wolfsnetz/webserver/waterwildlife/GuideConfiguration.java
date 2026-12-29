package com.wolfsnetz.webserver.waterwildlife;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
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
import java.util.List;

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
    private final List<GuideContents> volumes;

    public GuideConfiguration(List<GuideContents> volumes)
    {
        this.volumes = volumes;
    }

    // Static, because this class needs them itself.
    @Bean
    static GuideContents guideOfToday(GuideProperties properties)
    {
        return new GuideContents(properties, GuideVolume.TODAY);
    }

    @Bean
    static GuideContents guideOfThePast(GuideProperties properties)
    {
        return new GuideContents(properties, GuideVolume.PREHISTORIC);
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry)
    {
        for (GuideContents contents : volumes) {
            register(registry, contents, "**", CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
            register(registry, contents, "guide.json*", CacheControl.noCache());
        }
    }

    private static void register(ResourceHandlerRegistry registry, GuideContents contents, String files, CacheControl cacheControl)
    {
        GuideVolume volume = contents.volume();
        registry.addResourceHandler(volume.data() + files)
            .addResourceLocations("classpath:/" + volume.builtIn())
            .setCacheControl(cacheControl)
            // Nothing found may be remembered: after an update the same name is another file.
            .resourceChain(false)
            .addResolver(new EncodedResourceResolver())
            .addResolver(new ShownResolver(contents));
    }

    /** Looks in the contents that are shown now, instead of in a fixed place. */
    private static class ShownResolver extends PathResourceResolver
    {
        private final GuideContents contents;

        ShownResolver(GuideContents contents)
        {
            this.contents = contents;
        }

        @Override
        protected Resource getResource(String path, Resource builtIn) throws IOException
        {
            Resource location = contents.location();
            return location == null ? null : super.getResource(path, location);
        }
    }
}
