# SPDX-License-Identifier: LicenseRef-NULLIFY-Attribution-1.0
"""Optional real Chromium local-file acceptance test. Requires installed Playwright and Chromium."""
import argparse,json,pathlib,struct,tempfile
from playwright.sync_api import sync_playwright
def fixture_glb():
    b=struct.pack("<9f",0,0,0,1,0,0,0,1,0)
    d={"asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0}],"meshes":[{"primitives":[{"attributes":{"POSITION":0}}]}],"buffers":[{"byteLength":len(b)}],"bufferViews":[{"buffer":0,"byteLength":len(b)}],"accessors":[{"bufferView":0,"componentType":5126,"count":3,"type":"VEC3","min":[0,0,0],"max":[1,1,0]}]}
    j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
    return struct.pack("<4sII",b"glTF",2,12+8+len(j)+8+len(b))+struct.pack("<II",len(j),0x4e4f534a)+j+struct.pack("<II",len(b),0x004e4942)+b
def main():
    p=argparse.ArgumentParser();p.add_argument("--browser");p.add_argument("--studio",default="build/studio.html");a=p.parse_args()
    with tempfile.TemporaryDirectory() as td,sync_playwright() as engine:
        d=pathlib.Path(td);launch={"headless":True,"args":["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}; 
        if a.browser:launch["executable_path"]=a.browser
        browser=engine.chromium.launch(**launch);page=browser.new_page(viewport={"width":1280,"height":850});errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(pathlib.Path(a.studio).resolve().as_uri(),wait_until="load",timeout=30000);page.wait_for_function("window.SynthicStudio",timeout=20000)
        assert page.evaluate("window.SynthicStudio.getBackend()")=="webgl", "Actual WebGL renderer required"
        assert page.evaluate("window.SynthicStudio.getProject().scenes.length")==2
        page.locator("#entity-template").select_option("box");page.click("#add-entity");assert page.evaluate("window.SynthicStudio.getProject().scenes[0].entities.length")==11
        page.fill("#entity-name","Browser fixture box");page.fill("#position-0","3");page.click("#apply-entity")
        assert page.evaluate("window.SynthicStudio.getProject().scenes[0].entities.at(-1).transform.position[0]")==3
        page.click("#undo");assert page.evaluate("window.SynthicStudio.getProject().scenes[0].entities.at(-1).name")!="Browser fixture box"
        page.click("#redo")
        page.fill("#asset-rights","Original synthetic triangle test fixture")
        glb=d/"fixture.glb";glb.write_bytes(fixture_glb());page.locator("#glb-file").set_input_files(glb)
        page.wait_for_function("window.SynthicStudio.getProject().assets.length===1")
        page.click("#place-asset");page.wait_for_function("window.SynthicStudio.getProject().scenes[0].entities.at(-1).components.render.shape==='asset'")
        page.wait_for_timeout(300)
        assert "GLB " not in page.locator("#status").inner_text()
        with page.expect_download() as event:page.click("#save-project")
        project=d/"project.world.json";event.value.save_as(project)
        assert len(json.loads(project.read_text())["assets"])==1
        page.click("#play");page.wait_for_function("window.SynthicStudio.getFrame() && document.body.classList.contains('playing')")
        before=page.evaluate("window.SynthicStudio.getFrame().transforms.player.position[2]")
        page.keyboard.down("w");page.wait_for_timeout(650);page.keyboard.up("w")
        assert page.evaluate("window.SynthicStudio.getFrame().transforms.player.position[2]")<before
        page.click("#save-progress");page.click("#stop")
        with page.expect_download() as event:page.click("#export-game")
        game=d/"exported-game.html";event.value.save_as(game)
        other=browser.new_page();other.on("pageerror",lambda e:errors.append(str(e)))
        other.goto(game.as_uri(),wait_until="load",timeout=30000);other.wait_for_function("window.SynthicStudio && window.SynthicStudio.getFrame()",timeout=20000)
        assert other.evaluate("window.SynthicStudio.getBackend()")=="webgl"
        assert other.evaluate("document.body.classList.contains('play-only')")
        assert other.evaluate("window.SynthicStudio.getProject().assets.length") == 1
        assert not errors,errors
        print("Browser acceptance PASS: editor, transform, undo/redo, asset import/render, project save, movement, standalone game export and reopen.")
        browser.close()
if __name__=="__main__":main()
