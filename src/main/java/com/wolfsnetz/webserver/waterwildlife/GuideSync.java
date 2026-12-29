package com.wolfsnetz.webserver.waterwildlife;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.module.ModuleDescriptor.Version;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Looks for new releases of the Water Wildlife mod and its submod and takes over the contents of the field guide that are attached to them.
 * Whatever goes wrong, the contents shown until then stay.
 */
@Component
@ConditionalOnProperty("water-wildlife.guide.sync")
public class GuideSync
{
    private static final Logger LOGGER = LoggerFactory.getLogger(GuideSync.class);
    private static final long MAX_BYTES = 500_000_000;

    /** After a failure that says nothing about when to ask again. */
    private static final Duration RETRY = Duration.ofMinutes(10);

    /** Everybody behind the same connection shares the questions that GitHub answers in an hour, so others can use them up. */
    private static class NoQuestionsLeft extends IOException
    {
        private final Instant reset;

        NoQuestionsLeft(Instant reset)
        {
            super("GitHub answers no more questions from this connection until " + reset);
            this.reset = reset;
        }
    }

    /** The contents attached to a release. */
    private record Attached(Version version, URI address, long size, String checksum) {}

    private final GuideProperties properties;
    private final List<GuideContents> volumes;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).followRedirects(HttpClient.Redirect.NORMAL).build();
    /** What has arrived whole and was still not usable. It is not fetched again every hour. */
    private final Set<String> refused = new HashSet<>();
    private Instant next = Instant.MIN;

    public GuideSync(GuideProperties properties, List<GuideContents> volumes)
    {
        this.properties = properties;
        this.volumes = volumes;
    }

    @Scheduled(initialDelayString = "PT30S", fixedDelayString = "PT1M")
    void syncIfDue()
    {
        if (!Instant.now().isBefore(next))
            next = Instant.now().plus(sync());
    }

    /** Returns how long to wait before the next look. */
    Duration sync()
    {
        try {
            // One question for all, for there are few.
            JsonNode releases = releases();
            Duration wait = properties.interval();
            for (GuideContents contents : volumes)
                if (!update(contents, releases))
                    wait = RETRY;
            return wait;
        }
        catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return RETRY;
        }
        catch (NoQuestionsLeft e) {
            LOGGER.warn("Could not look for a new Water Wildlife field guide: {}", e.getMessage());
            Duration wait = Duration.between(Instant.now(), e.reset);
            // Not longer than usual, if a clock is wrong.
            return wait.isNegative() ? RETRY : wait.compareTo(properties.interval()) > 0 ? properties.interval() : wait;
        }
        catch (IOException | RuntimeException e) {
            LOGGER.warn("Could not look for a new Water Wildlife field guide: {}", e.toString());
            return RETRY;
        }
    }

    /** Whether a volume is up to date now. If not, the others still are. */
    private boolean update(GuideContents contents, JsonNode releases) throws InterruptedException
    {
        try {
            Optional<Attached> newest = newest(contents.volume(), releases);
            if (newest.isPresent())
                fetch(contents, newest.get());
            return true;
        }
        catch (IOException | RuntimeException e) {
            LOGGER.warn("Could not update the Water Wildlife field guide {}: {}", contents.volume(), e.toString());
            return false;
        }
    }

    private JsonNode releases() throws IOException, InterruptedException
    {
        HttpResponse<byte[]> response = answer(request(properties.releases()).header("Accept", "application/vnd.github+json").build(), HttpResponse.BodyHandlers.ofByteArray(), Duration.ofMinutes(1));
        return objectMapper.readTree(response.body());
    }

    /** Of the newest version. A release gets its contents some minutes after it is published, and old ones and those of the other mod have none. */
    private static Optional<Attached> newest(GuideVolume volume, JsonNode releases)
    {
        Pattern file = volume.file();
        Attached newest = null;
        for (JsonNode release : releases) {
            if (release.path("draft").asBoolean(false) || release.path("prerelease").asBoolean(false))
                continue;
            for (JsonNode asset : release.path("assets")) {
                Matcher name = file.matcher(asset.path("name").asString(""));
                String digest = asset.path("digest").asString("");
                if (!name.matches() || !asset.path("state").asString("").equals("uploaded") || !digest.matches("sha256:[0-9a-f]{64}"))
                    continue;
                Version version = Version.parse(name.group(1));
                if (newest == null || version.compareTo(newest.version()) > 0)
                    newest = new Attached(version, URI.create(asset.path("browser_download_url").asString()), asset.path("size").asLong(0), digest.substring("sha256:".length()));
            }
        }
        return Optional.ofNullable(newest);
    }

    private void fetch(GuideContents contents, Attached attached) throws IOException, InterruptedException
    {
        if (contents.isShown(attached.checksum()) || refused.contains(attached.checksum()) || !contents.isWanted(attached.version()))
            return;
        Path archive = contents.downloads().resolve("download.zip");
        if (attached.size() > MAX_BYTES || Files.getFileStore(archive.getParent()).getUsableSpace() < 4 * attached.size())
            throw new IOException("There is no room for " + attached.size() + " bytes");
        LOGGER.info("Fetching the Water Wildlife field guide {} {}", contents.volume(), attached.version());
        try {
            answer(request(attached.address()).build(), HttpResponse.BodyHandlers.ofFile(archive), Duration.ofMinutes(30));
            if (!checksum(archive).equals(attached.checksum()))
                throw new IOException("The download is not complete");
            try {
                contents.install(archive, attached.checksum());
            }
            catch (IOException | RuntimeException e) {
                refused.add(attached.checksum());
                throw e;
            }
        }
        finally {
            Files.deleteIfExists(archive);
        }
    }

    /** The time limit is for the whole answer. That of the request itself would end with the first byte. */
    private <T> HttpResponse<T> answer(HttpRequest request, HttpResponse.BodyHandler<T> handler, Duration limit) throws IOException, InterruptedException
    {
        CompletableFuture<HttpResponse<T>> pending = httpClient.sendAsync(request, handler);
        try {
            HttpResponse<T> response = pending.get(limit.toSeconds(), TimeUnit.SECONDS);
            if (response.headers().firstValue("x-ratelimit-remaining").orElse("").equals("0") && (response.statusCode() == 403 || response.statusCode() == 429))
                throw new NoQuestionsLeft(Instant.ofEpochSecond(response.headers().firstValueAsLong("x-ratelimit-reset").orElse(0)));
            if (response.statusCode() != 200)
                throw new IOException("GitHub answered " + response.statusCode());
            return response;
        }
        catch (ExecutionException e) {
            throw new IOException(e.getCause());
        }
        catch (TimeoutException e) {
            throw new IOException("GitHub took too long", e);
        }
        finally {
            pending.cancel(true);
        }
    }

    private static HttpRequest.Builder request(URI address)
    {
        return HttpRequest.newBuilder(address).header("User-Agent", "field-guide-sync");
    }

    private static String checksum(Path file) throws IOException
    {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream input = new DigestInputStream(Files.newInputStream(file), digest)) {
                input.transferTo(OutputStream.nullOutputStream());
            }
            return HexFormat.of().formatHex(digest.digest());
        }
        catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
