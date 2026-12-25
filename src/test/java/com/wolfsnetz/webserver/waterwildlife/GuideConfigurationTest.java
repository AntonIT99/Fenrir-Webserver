package com.wolfsnetz.webserver.waterwildlife;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
    "app.display-name=Test Webserver",
    "app.bootstrap-admin.username=admin",
    "app.bootstrap-admin.password=admin123"
})
class GuideConfigurationTest
{
    private static final String DATA = "/games/minecraft/water-wildlife/data/";
    private static final Path DATABASE = Path.of("build", "test-data", "field-guide.sqlite");

    @TempDir
    static Path folder;

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private GuideContents contents;
    private MockMvc mvc;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws IOException
    {
        Files.deleteIfExists(DATABASE);
        registry.add("spring.datasource.url", () -> "jdbc:sqlite:" + DATABASE);
        registry.add("water-wildlife.guide.folder", () -> folder.resolve("guide").toString());
    }

    @BeforeEach
    void setUp()
    {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    /** The versions are higher than any that the server under test may have been built with. */
    @Test
    void showsAnUpdateWithoutARestart() throws Exception
    {
        install("1000.0.0", "first");
        mvc.perform(get(DATA + "models/perch.json")).andExpect(status().isOk()).andExpect(content().string("first")).andExpect(header().string("Cache-Control", containsString("immutable")));
        install("1000.1.0", "second");
        mvc.perform(get(DATA + "models/perch.json")).andExpect(content().string("second"));
        mvc.perform(get(DATA + "models/perch.json").header("Accept-Encoding", "gzip")).andExpect(header().string("Content-Encoding", "gzip")).andExpect(content().string("second, compressed"));
        mvc.perform(get(DATA + "guide.json")).andExpect(content().string(containsString("1000.1.0"))).andExpect(header().string("Cache-Control", "no-cache"));
        mvc.perform(get(DATA + "../current")).andExpect(status().is4xxClientError());
        mvc.perform(get(DATA + "models/none.json")).andExpect(status().isNotFound());
    }

    private void install(String version, String model) throws IOException
    {
        Map<String, String> files = GuideSyncTest.contents(version, "europe");
        files.put("models/perch.json", model);
        files.put("models/perch.json.gz", model + ", compressed");
        byte[] archive = GuideSyncTest.archive(files);
        contents.install(Files.write(folder.resolve("archive.zip"), archive), GuideSyncTest.checksum(archive));
    }
}
