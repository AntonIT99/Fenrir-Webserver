package com.wolfsnetz.webserver.waterwildlife;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.util.FileSystemUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.module.ModuleDescriptor.Version;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Enumeration;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * The contents that are shown of one volume of the field guide: those of a release that {@link GuideSync} has fetched, or those that this
 * server was built with, as long as they are newer.
 *
 * <p>Each release has a folder of its own, named by its checksum. The file {@code current} names the one that is shown, so a
 * restart in the middle of an installation does no harm.
 */
public class GuideContents
{
    /** What the page can read. Raised together with FORMAT in tools/browser_guide.py of the mod. */
    static final int FORMAT = 1;

    private static final Logger LOGGER = LoggerFactory.getLogger(GuideContents.class);
    private static final String GUIDE = "guide.json";
    private static final String CURRENT = "current";
    private static final long MAX_BYTES = 1_000_000_000;
    private static final int MAX_FILES = 50_000;
    private static final List<String> LANGUAGES = List.of("de", "en", "fr");

    /** One set of contents. Its checksum is null if this server was built with it. */
    private record Contents(Resource location, Version version, String checksum) {}

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final GuideVolume volume;
    private final Path folder;
    /** Null if this server was built without any and none are installed. */
    private volatile Contents shown;

    GuideContents(GuideProperties properties, GuideVolume volume)
    {
        this(properties, volume, new ClassPathResource(volume.builtIn()));
    }

    GuideContents(GuideProperties properties, GuideVolume volume, Resource builtIn)
    {
        this.volume = volume;
        folder = volume.folder(properties);
        shown = builtIn(builtIn);
        Contents installed = installed();
        if (installed != null && isWanted(installed.version()))
            shown = installed;
        if (shown != null)
            LOGGER.info("Water Wildlife field guide {} {} is shown, {}", volume, shown.version(), shown.checksum() == null ? "as built in" : "from its release");
    }

    GuideVolume volume()
    {
        return volume;
    }

    /** Where the files are now. Null if there are none. */
    Resource location()
    {
        Contents contents = shown;
        return contents == null ? null : contents.location();
    }

    /** Whether contents of this version would not be a step back. The release of a version replaces what was built in before it. */
    boolean isWanted(Version version)
    {
        Contents contents = shown;
        return contents == null || version.compareTo(contents.version()) >= 0;
    }

    boolean isShown(String checksum)
    {
        Contents contents = shown;
        return contents != null && checksum.equals(contents.checksum());
    }

    /** Where a download may lie until it is installed. */
    Path downloads() throws IOException
    {
        return Files.createDirectories(folder);
    }

    /** Unpacks and checks the contents, and only then shows them. Those shown until now stay for pages that are still loading. */
    synchronized void install(Path archive, String checksum) throws IOException
    {
        Path unpacked = folder.resolve("unpacking");
        FileSystemUtils.deleteRecursively(unpacked);
        try {
            unpack(archive, unpacked);
            Version version = check(unpacked);
            if (!isWanted(version))
                throw new IOException("Contents of " + version + " are older than those shown");
            Path target = folder.resolve(checksum);
            FileSystemUtils.deleteRecursively(target);
            Files.move(unpacked, target);
            Path next = Files.writeString(folder.resolve(CURRENT + ".new"), checksum);
            Files.move(next, folder.resolve(CURRENT), StandardCopyOption.REPLACE_EXISTING);

            Contents before = shown;
            shown = new Contents(location(target), version, checksum);
            deleteAllBut(before == null || before.checksum() == null ? Set.of(checksum) : Set.of(checksum, before.checksum()));
            LOGGER.info("Water Wildlife field guide {} {} is installed and shown", volume, version);
        }
        finally {
            FileSystemUtils.deleteRecursively(unpacked);
        }
    }

    private Contents builtIn(Resource location)
    {
        try {
            Resource guide = location.createRelative(GUIDE);
            if (!guide.exists())
                return null;
            try (InputStream input = guide.getInputStream()) {
                return new Contents(location, Version.parse(objectMapper.readTree(input).path("version").asString()), null);
            }
        }
        catch (IOException | RuntimeException e) {
            LOGGER.error("The built-in Water Wildlife field guide {} is not readable", volume, e);
            return null;
        }
    }

    private Contents installed()
    {
        Path current = folder.resolve(CURRENT);
        if (!Files.exists(current))
            return null;
        try {
            String checksum = Files.readString(current).strip();
            if (!checksum.matches("[0-9a-f]{64}"))
                throw new IOException(current + " does not name a checksum");
            Path target = folder.resolve(checksum);
            return new Contents(location(target), check(target), checksum);
        }
        catch (IOException | RuntimeException e) {
            // It is fetched again.
            LOGGER.warn("The installed Water Wildlife field guide {} is not usable: {}", volume, e.toString());
            return null;
        }
    }

    private static Resource location(Path folder)
    {
        // Only with the slash at its end is it a folder for Spring.
        return new FileSystemResource(folder + "/");
    }

    private static void unpack(Path archive, Path target) throws IOException
    {
        long left = MAX_BYTES;
        int files = 0;
        byte[] buffer = new byte[1 << 16];
        try (ZipFile zip = new ZipFile(archive.toFile())) {
            for (Enumeration<? extends ZipEntry> entries = zip.entries(); entries.hasMoreElements(); ) {
                ZipEntry entry = entries.nextElement();
                Path file = target.resolve(entry.getName()).normalize();
                if (!file.startsWith(target) || ++files > MAX_FILES)
                    throw new IOException("The archive must not hold " + entry.getName());
                if (entry.isDirectory())
                    continue;
                Files.createDirectories(file.getParent());
                try (InputStream input = zip.getInputStream(entry); OutputStream output = Files.newOutputStream(file)) {
                    for (int count; (count = input.read(buffer)) >= 0; ) {
                        // Counted while unpacking: the sizes an archive states need not be true.
                        if ((left -= count) < 0)
                            throw new IOException("The archive is too large");
                        output.write(buffer, 0, count);
                    }
                }
            }
        }
    }

    /** Looks whether everything is there that the page asks for, and returns the version. */
    private Version check(Path contents) throws IOException
    {
        JsonNode guide;
        try (InputStream input = Files.newInputStream(contents.resolve(GUIDE))) {
            guide = objectMapper.readTree(input);
        }
        catch (RuntimeException e) {
            throw new IOException(GUIDE + " is not readable", e);
        }
        if (guide.path("format").asInt(0) != FORMAT)
            throw new IOException("The page cannot read format " + guide.path("format"));
        if (guide.path("species").isEmpty() || guide.path("realms").isEmpty() || guide.path("stamp").asString("").isEmpty())
            throw new IOException(GUIDE + " is not complete");
        // A volume of the past has a timeline instead.
        if (guide.has("map"))
            require(contents, "world_map.png");
        require(contents, "icons.webp");
        for (String language : LANGUAGES)
            require(contents, "lang/" + language + ".json");
        for (JsonNode realm : guide.path("realms"))
            require(contents, "sceneries/" + realm.asString() + "-small.webp");
        // Since 1.7.0 of the mod there are blocky models beside the detailed ones.
        List<String> kinds = guide.path("blocky").asBoolean(false) ? List.of("", "blocky/") : List.of("");
        for (JsonNode species : guide.path("species")) {
            for (String kind : kinds) {
                require(contents, kind + "models/" + species.path("id").asString() + ".json");
                for (JsonNode look : species.path("looks"))
                    require(contents, kind + "textures/" + look.path("texture").asString() + ".webp");
            }
            for (JsonNode scenery : species.path("sceneries"))
                require(contents, "sceneries/" + scenery.asString() + ".webp");
        }
        try {
            return Version.parse(guide.path("version").asString());
        }
        catch (RuntimeException e) {
            throw new IOException(GUIDE + " names no version", e);
        }
    }

    private static void require(Path contents, String file) throws IOException
    {
        if (!Files.isRegularFile(contents.resolve(file)))
            throw new IOException(file + " is missing");
    }

    /** Only what this class has made: folders named by a checksum. */
    private void deleteAllBut(Set<String> kept) throws IOException
    {
        List<Path> old;
        try (Stream<Path> files = Files.list(folder)) {
            old = files.filter(file -> file.getFileName().toString().matches("[0-9a-f]{64}") && !kept.contains(file.getFileName().toString())).toList();
        }
        for (Path file : old)
            FileSystemUtils.deleteRecursively(file);
    }
}
