package com.wolfsnetz.webserver.waterwildlife;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** The volumes of the field guide besides the first. They all have the same page, which shows the contents that lie beside its address. */
@Controller
public class GuideController
{
    private final GuideContents prehistoric;

    public GuideController(List<GuideContents> contents)
    {
        prehistoric = contents.stream().filter(one -> one.volume() == GuideVolume.PREHISTORIC).findAny().orElseThrow();
    }

    @GetMapping("/games/minecraft/water-wildlife/prehistoric")
    public String withoutSlash()
    {
        return "redirect:" + GuideVolume.PREHISTORIC.page();
    }

    /** There is no such page before the first release of the submod has brought its contents. */
    @GetMapping("/games/minecraft/water-wildlife/prehistoric/")
    public String prehistoric()
    {
        if (prehistoric.location() == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return "forward:" + GuideVolume.PAGE + "index.html";
    }
}
