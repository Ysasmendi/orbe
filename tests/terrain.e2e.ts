import { test, expect } from "@playwright/test"
import { readFileSync } from "node:fs"

test("the WebGL relief shader interpolates an 8704 m crossing without false contours", async ({ page }) => {
  const shader = readFileSync("src/globe/elevation.glsl", "utf8")
  const samples = await page.evaluate((source) => {
    const canvas = document.createElement("canvas")
    canvas.width = 5
    canvas.height = 1
    const gl = canvas.getContext("webgl2", { antialias: false })!
    const program = gl.createProgram()!
    function compile(type: number, code: string) {
      const stage = gl.createShader(type)!
      gl.shaderSource(stage, "#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n" + code)
      gl.compileShader(stage)
      if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(stage)!)
      gl.attachShader(program, stage)
    }
    compile(
      gl.VERTEX_SHADER,
      "void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}",
    )
    compile(
      gl.FRAGMENT_SHADER,
      source +
        "\nuniform sampler2D dem;out vec4 color;void main(){" +
        "vec2 uv=vec2(.25+.125*(gl_FragCoord.x-.5),.5);" +
        "vec3 data=heightAndSlope(dem,uv);" +
        "color=vec4((data.x-8703.)*80.,data.y*160.,(1.-data.z)*160.,255.)/255.;}",
    )
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)!)
    gl.useProgram(program)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    // Deliberately disable hardware interpolation. Red changes by one
    // while green jumps from 255 to 1. Both slope channels vary as well.
    const row = [161, 255, 128, 202, 162, 1, 202, 128]
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      2,
      2,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([...row, ...row]),
    )
    for (const mode of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, mode, gl.NEAREST)
    gl.disable(gl.DITHER)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const result = new Uint8Array(20)
    gl.readPixels(0, 0, 5, 1, gl.RGBA, gl.UNSIGNED_BYTE, result)
    gl.deleteProgram(program)
    return Array.from(result)
  }, shader)
  expect(samples).toEqual([0, 40, 80, 120, 160].flatMap((n) => [n, n, n, 255]))
})
