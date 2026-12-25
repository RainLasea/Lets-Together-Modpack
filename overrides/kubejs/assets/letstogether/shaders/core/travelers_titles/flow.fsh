#version 150

uniform sampler2D Sampler0;
uniform vec4 ColorModulator;
uniform float FlowPhase;
uniform vec3 Palette0;
uniform vec3 Palette1;
uniform vec3 Palette2;
uniform vec2 TitleSize;

in vec2 texCoord;
in vec2 flowCoord;
in vec4 vertexColor;

out vec4 fragColor;

const float BAYER4[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
);

void main() {
    vec4 glyph = texture(Sampler0, texCoord);
    // otf glyph atlases use R8; bitmap fallback fonts use RGBA.
    float coverage = glyph.r * glyph.a;
    float alpha = coverage * vertexColor.a * ColorModulator.a;
    if (alpha < 0.01) discard;

    // Snap the color field to the font's own pixel grid, independent of GUI scale.
    vec2 gridSize = vec2(max(1.0, TitleSize.x * 12.0 / TitleSize.y), 12.0);
    vec2 pixel = floor(flowCoord * gridSize);
    vec2 gridCoord = (pixel + 0.5) / gridSize;
    float bend = 0.10 * sin(gridCoord.y * 3.0 + FlowPhase * 6.2831853);
    float phase = fract(gridCoord.x * 0.72 + gridCoord.y * 0.18 + bend - FlowPhase);
    float segment = phase * 3.0;
    // Four color levels per palette transition, with a stable 4x4 ordered dither.
    ivec2 cell = ivec2(mod(pixel, 4.0));
    float threshold = (BAYER4[cell.y * 4 + cell.x] + 0.5) / 16.0;
    float ramp = fract(segment) * 3.0;
    float weight = (floor(ramp) + step(threshold, fract(ramp))) / 3.0;
    vec3 fill;
    if (segment < 1.0) fill = mix(Palette0, Palette1, weight);
    else if (segment < 2.0) fill = mix(Palette1, Palette2, weight);
    else fill = mix(Palette2, Palette0, weight);

    fragColor = vec4(fill * vertexColor.rgb * ColorModulator.rgb, alpha);
}
