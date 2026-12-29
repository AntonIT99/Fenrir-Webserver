package com.wolfsnetz.webserver.waterwildlife;

import java.nio.file.Path;
import java.util.regex.Pattern;

/** The volumes of the field guide. Each belongs to a mod with releases of its own, and they are shown and updated independently. */
enum GuideVolume
{
    /** The animals of today, by the regions of the world. */
    TODAY("waterwildlife", ""),
    /** The extinct animals of the submod, by the periods in which they lived. */
    PREHISTORIC("waterwildlife_prehistoric", "prehistoric/");

    static final String PAGE = "/games/minecraft/water-wildlife/";

    private final String mod;
    private final String path;

    GuideVolume(String mod, String path)
    {
        this.mod = mod;
        this.path = path;
    }

    /** Where its page is, with a slash at the end. */
    String page()
    {
        return PAGE + path;
    }

    /** Where the page asks for the contents. */
    String data()
    {
        return page() + "data/";
    }

    /** Where contents that this server was built with would be. */
    String builtIn()
    {
        return "static" + data();
    }

    Path folder(GuideProperties properties)
    {
        return properties.folder().resolve(path).toAbsolutePath().normalize();
    }

    /** The name of the file with its contents that is attached to a release, with the version as its first group. */
    Pattern file()
    {
        return Pattern.compile(mod + "-(\\d+(?:\\.\\d+)*)-browser-guide-format" + GuideContents.FORMAT + "\\.zip");
    }
}
