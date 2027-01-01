package com.wolfsnetz.webserver.waterwildlife;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Plays through what the releases of the mod may bring, against a server that answers like GitHub. */
class GuideSyncTest
{
    @TempDir
    Path scratch;
    private Path folder;

    private final List<String> releases = new ArrayList<>();
    private final Map<String, byte[]> files = new TreeMap<>();
    private final List<String> fetched = new ArrayList<>();
    private HttpServer github;
    /** When GitHub answers again, in seconds since 1970. Null while it does. */
    private Long silentUntil;

    @BeforeEach
    void start() throws IOException
    {
        folder = scratch.resolve("data/guide");
        github = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        github.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            byte[] answer = path.equals("/releases") ? ("[" + String.join(",", releases) + "]").getBytes(StandardCharsets.UTF_8) : files.get(path);
            if (!path.equals("/releases"))
                fetched.add(path);
            if (silentUntil != null) {
                exchange.getResponseHeaders().add("x-ratelimit-remaining", "0");
                exchange.getResponseHeaders().add("x-ratelimit-reset", silentUntil.toString());
                exchange.sendResponseHeaders(403, -1);
                exchange.close();
                return;
            }
            exchange.sendResponseHeaders(answer == null ? 404 : 200, answer == null ? -1 : answer.length);
            if (answer != null)
                exchange.getResponseBody().write(answer);
            exchange.close();
        });
        github.start();
    }

    @AfterEach
    void stop()
    {
        github.stop(0);
    }

    @Test
    void takesOverTheNewestRelease() throws IOException
    {
        release("1.9.0", contents("1.9.0", "europe"));
        release("1.10.0", contents("1.10.0", "europe", "black_sea"));
        GuideContents contents = shown(null);
        assertNull(contents.location());

        sync(contents);
        assertEquals("1.10.0", version(contents));
        assertTrue(contents.location().createRelative("sceneries/black_sea-small.webp").exists());
        assertEquals("1.10.0", version(shown(null)), "after a restart");
    }

    @Test
    void fetchesEachReleaseOnce() throws IOException
    {
        release("1.2.0", contents("1.2.0", "europe"));
        GuideContents contents = shown(null);
        sync(contents);
        sync(contents);
        assertEquals(1, fetched.size());
    }

    @Test
    void replacesWhatWasBuiltInOnlyByWhatIsNotOlder() throws IOException
    {
        Path builtIn = unpacked(contents("1.2.0", "europe"));
        GuideContents contents = shown(new FileSystemResource(builtIn + "/"));
        release("1.1.0", contents("1.1.0", "europe"));
        sync(contents);
        assertEquals(List.of(), fetched);

        release("1.2.0", contents("1.2.0", "europe", "siberia"));
        sync(contents);
        assertTrue(contents.location().createRelative("sceneries/siberia-small.webp").exists());

        Path newer = unpacked(contents("1.3.0", "europe"));
        assertEquals("1.3.0", version(shown(new FileSystemResource(newer + "/"))), "a newer server");
    }

    @Test
    void keepsWhatItHasIfAReleaseIsNotUsable() throws IOException
    {
        GuideContents contents = shown(null);
        GuideSync sync = new GuideSync(properties(), List.of(contents));
        release("1.2.0", contents("1.2.0", "europe"));
        sync.sync();

        Map<String, String> incomplete = contents("1.3.0", "europe");
        incomplete.remove("models/perch.json");
        release("1.3.0", incomplete);
        sync.sync();
        sync.sync();
        assertEquals("1.2.0", version(contents));
        assertEquals(2, fetched.size(), "not fetched again and again");

        Map<String, String> outside = contents("1.4.0", "europe");
        outside.put("../../outside.txt", "");
        release("1.4.0", outside);
        sync.sync();
        assertEquals("1.2.0", version(contents));
        assertFalse(Files.exists(scratch.resolve("data/outside.txt")));

        release("1.5.0", contents("1.5.0", "europe"));
        files.put("/1.5.0", new byte[]{1, 2, 3});
        sync.sync();
        assertEquals("1.2.0", version(contents), "a checksum that does not match");

        github.stop(0);
        sync.sync();
        assertEquals("1.2.0", version(contents), "GitHub is not reachable");
        try (var left = Files.list(folder)) {
            assertEquals(2, left.count(), "only the contents and the file that names them");
        }
    }

    @Test
    void asksAgainAsSoonAsGitHubAnswers() throws IOException
    {
        release("1.2.0", contents("1.2.0", "europe"));
        GuideContents contents = shown(null);
        GuideSync sync = new GuideSync(properties(), List.of(contents));
        silentUntil = Instant.now().getEpochSecond() + 1200;
        Duration wait = sync.sync();
        assertTrue(wait.toSeconds() > 1100 && wait.toSeconds() <= 1200, wait.toString());
        silentUntil = Instant.now().getEpochSecond() + 100_000;
        assertEquals(Duration.ofHours(1), sync.sync());

        silentUntil = null;
        assertEquals(Duration.ofHours(1), sync.sync());
        assertEquals("1.2.0", version(contents));
    }

    @Test
    void leavesContentsForAnotherPageAlone() throws IOException
    {
        release("2.0.0", contents("2.0.0", "europe"));
        releases.replaceAll(release -> release.replace("format1", "format2"));
        GuideContents contents = shown(null);
        sync(contents);
        assertNull(contents.location());
        assertEquals(List.of(), fetched);
    }

    @Test
    void keepsTheVolumesApart() throws IOException
    {
        release("waterwildlife_prehistoric", "0.1.0", contents("0.1.0", "devonian"));
        release("1.5.0", contents("1.5.0", "europe"));
        GuideContents today = shown(null);
        GuideContents past = new GuideContents(properties(), GuideVolume.PREHISTORIC);
        GuideSync sync = new GuideSync(properties(), List.of(today, past));
        assertEquals(Duration.ofHours(1), sync.sync());
        assertEquals("1.5.0", version(today));
        assertEquals("0.1.0", version(past));

        Map<String, String> incomplete = contents("1.6.0", "europe");
        incomplete.remove("models/perch.json");
        release("1.6.0", incomplete);
        Map<String, String> withoutMap = contents("0.2.0", "devonian", "permian");
        withoutMap.remove("world_map.png");
        withoutMap.computeIfPresent("guide.json", (file, text) -> text.replace("\"map\": [], ", ""));
        release("waterwildlife_prehistoric", "0.2.0", withoutMap);
        sync.sync();
        assertEquals("1.5.0", version(today));
        assertEquals("0.2.0", version(past), "although the other one failed, and without a map of the world");
        assertEquals("0.2.0", version(new GuideContents(properties(), GuideVolume.PREHISTORIC)), "after a restart");
        assertEquals("1.5.0", version(shown(null)));
    }

    private GuideProperties properties()
    {
        return new GuideProperties(true, address("/releases"), folder, Duration.ofHours(1));
    }

    private URI address(String path)
    {
        return URI.create("http://127.0.0.1:" + github.getAddress().getPort() + path);
    }

    private GuideContents shown(Resource builtIn)
    {
        return new GuideContents(properties(), GuideVolume.TODAY, builtIn == null ? new FileSystemResource(folder + "/nothing/") : builtIn);
    }

    private void sync(GuideContents contents)
    {
        new GuideSync(properties(), List.of(contents)).sync();
    }

    private static String version(GuideContents contents) throws IOException
    {
        return contents.location().createRelative("guide.json").getContentAsString(StandardCharsets.UTF_8).replaceAll(".*\"version\":\"([^\"]+)\".*", "$1");
    }

    private void release(String version, Map<String, String> contents) throws IOException
    {
        release("waterwildlife", version, contents);
    }

    private void release(String mod, String version, Map<String, String> contents) throws IOException
    {
        byte[] archive = archive(contents);
        files.put("/" + version, archive);
        releases.add("""
            {"draft": false, "prerelease": false, "assets": [
                {"name": "%5$s-forge-1.20.1-%1$s.jar", "state": "uploaded", "size": 1, "digest": null, "browser_download_url": "%2$s"},
                {"name": "%5$s-%1$s-browser-guide-format1.zip", "state": "uploaded", "size": %3$d, "digest": "sha256:%4$s", "browser_download_url": "%2$s"}]}
            """.formatted(version, address("/" + version), archive.length, checksum(archive), mod));
    }

    @Test
    void wantsBothKindsOfModelsIfThereAreTwo() throws IOException
    {
        GuideContents contents = shown(null);
        GuideSync sync = new GuideSync(properties(), List.of(contents));
        release("1.6.0", contents("1.6.0", "europe"));
        sync.sync();
        assertEquals("1.6.0", version(contents), "only the detailed ones, as before");

        Map<String, String> both = contents("1.7.0", "europe");
        both.computeIfPresent("guide.json", (file, text) -> text.replace("\"map\"", "\"blocky\": true, \"map\""));
        both.put("blocky/models/perch.json", "{}");
        release("1.7.0", both);
        sync.sync();
        assertEquals("1.6.0", version(contents), "a blocky texture is missing");

        both.put("blocky/textures/perch.webp", "{}");
        release("1.7.1", new TreeMap<>(both));
        sync.sync();
        assertEquals("1.7.0", version(contents));
    }

    /** One animal that lives in all these regions. */
    static Map<String, String> contents(String version, String... realms)
    {
        Map<String, String> contents = new TreeMap<>();
        String names = "[\"" + String.join("\", \"", realms) + "\"]";
        contents.put("guide.json", "{\"format\": 1, \"version\":\"%s\", \"stamp\": \"%s\", \"map\": [], \"realms\": %s, \"species\": [{\"id\": \"perch\", \"looks\": [{\"texture\": \"perch\"}], \"sceneries\": %s}]}"
            .formatted(version, version, names, names));
        for (String file : List.of("world_map.png", "icons.webp", "lang/de.json", "lang/en.json", "lang/fr.json", "models/perch.json", "textures/perch.webp"))
            contents.put(file, "{}");
        for (String realm : realms) {
            contents.put("sceneries/" + realm + ".webp", "");
            contents.put("sceneries/" + realm + "-small.webp", "");
        }
        return contents;
    }

    static byte[] archive(Map<String, String> contents) throws IOException
    {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            for (Map.Entry<String, String> file : contents.entrySet()) {
                zip.putNextEntry(new ZipEntry(file.getKey()));
                zip.write(file.getValue().getBytes(StandardCharsets.UTF_8));
            }
        }
        return bytes.toByteArray();
    }

    static String checksum(byte[] bytes)
    {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        }
        catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private Path unpacked(Map<String, String> contents) throws IOException
    {
        Path target = Files.createTempDirectory(scratch, "built-in");
        for (Map.Entry<String, String> file : contents.entrySet()) {
            Path path = target.resolve(file.getKey());
            Files.createDirectories(path.getParent());
            Files.writeString(path, file.getValue());
        }
        return target;
    }
}
