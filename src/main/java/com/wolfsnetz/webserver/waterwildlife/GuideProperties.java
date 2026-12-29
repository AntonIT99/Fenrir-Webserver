package com.wolfsnetz.webserver.waterwildlife;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.net.URI;
import java.nio.file.Path;
import java.time.Duration;

/**
 * @param sync     whether to look for new releases of the mod
 * @param releases the list of releases, as GitHub's API gives it. All volumes share it, so it has to be long enough for those of the mod that is released less often
 * @param folder   where the contents of a release are kept, those of further volumes in folders inside it
 * @param interval how often to look; GitHub answers 60 questions an hour to everybody behind the same connection
 */
@ConfigurationProperties(prefix = "water-wildlife.guide")
public record GuideProperties(
    @DefaultValue("false") boolean sync,
    @DefaultValue("https://api.github.com/repos/AntonIT99/Water-Wildlife-Mod/releases?per_page=50") URI releases,
    @DefaultValue("./data/water-wildlife-guide") Path folder,
    @DefaultValue("1h") Duration interval
) {}
