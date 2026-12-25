#version 150

/*
 * The Play flame was adapted from pixelfx.
 * https://github.com/patch-gg/pixelfx/blob/main/src/fx/fire/_lib.js
 *
 * MIT License
 * Copyright (c) 2026 Patch
 * Copyright (c) 2026 Hugo Duprez
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

uniform sampler2D NoiseTexture; // Retained for compatibility; not sampled.
uniform float Amount;
uniform float Time;
uniform float Intensity;
uniform vec2 HudOrigin;
uniform vec2 HudSize;
uniform vec4 FlameCore;
uniform float RoundDepth;
in vec2 texCoord;
out vec4 fragColor;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float soulValueNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash21(i), hash21(i+vec2(1.0,0.0)), f.x),
               mix(hash21(i+vec2(0.0,1.0)), hash21(i+vec2(1.0,1.0)), f.x), f.y);
}
float fbm(vec2 p) {
    float v = 0.0;
    v += 0.52 * soulValueNoise(p);
    p = p * 2.03 + 13.7;
    v += 0.29 * soulValueNoise(p);
    p = p * 2.07 + 8.2;
    v += 0.19 * soulValueNoise(p);
    return v;
}

vec3 palette(float heat, float danger) {
    vec3 deep = mix(vec3(0.19, 0.035, 0.43), vec3(0.36, 0.015, 0.025), danger);
    vec3 middle = mix(vec3(0.48, 0.12, 0.88), vec3(0.78, 0.045, 0.055), danger);
    vec3 inner = mix(vec3(0.30, 0.43, 1.00), vec3(1.00, 0.24, 0.035), danger);
    vec3 hot = mix(vec3(0.66, 0.83, 1.00), vec3(1.00, 0.72, 0.30), danger);
    vec3 c = mix(deep, middle, smoothstep(0.05, 0.38, heat));
    c = mix(c, inner, smoothstep(0.30, 0.72, heat));
    return mix(c, hot, smoothstep(0.72, 1.00, heat));
}

void main() {
    float sanity = clamp(Amount / 10.0, 0.0, 1.0);
    if (sanity <= 0.0) {
        fragColor = vec4(0.0);
        return;
    }

    vec2 pixel = HudOrigin + vec2(texCoord.x, 1.0 - texCoord.y) * HudSize;
    pixel = floor(pixel) + 0.5;
    float t = Time * 1.44;
    float activity = clamp(Intensity * 0.5, 0.0, 1.0);

    // Anchor the shallow base arc in HUD pixels.
    float bottom = min(FlameCore.y + RoundDepth, HudOrigin.y + HudSize.y - 1.0);
    vec2 p = vec2(pixel.x - FlameCore.x, bottom - pixel.y);
    float width = max(1.0, FlameCore.z) * 0.80 * mix(0.55, 1.0, sqrt(sanity));
    float height = max(4.5, FlameCore.w * 1.295 * mix(0.32, 1.0, sqrt(sanity)));
    float across = p.x / width;
    float arc = clamp(RoundDepth * 0.21, 0.0, 1.25) * min(across * across, 1.0);
    float rise = p.y - arc;
    float y = rise / height;

    // Retain the rounded shoulder and tapered point of the Play flame.
    float flow = y * 2.5 - t * 1.8;
    float bend = (soulValueNoise(vec2(7.3, flow)) - 0.5) * width * 0.84;
    float x = p.x - bend * smoothstep(0.12, 0.90, y);
    float baseY = min(0.0, (y - 0.17) / 0.32);
    float shoulder = sqrt(max(0.0, 1.0 - baseY * baseY));
    float taper = pow(clamp((1.0 - y) / 0.83, 0.0, 1.0), 0.85);
    float radius = width * 0.94 * shoulder * taper;
    float body = radius - abs(x);
    float density = body;

    float tongueHeight = max(2.8, height * 0.25);
    float cellSpacing = max(tongueHeight * 2.8, height * 0.90);
    float rootMask = smoothstep(0.14, 0.34, y);
    float upperEdge = smoothstep(0.68, 0.91, y);
    float erosion = 0.0;
    for (int j = 0; j < 2; j++) {
        float lane = float(j);
        float side = 2.0 * lane - 1.0;
        float scroll = t * mix(0.83, 0.69, lane) + lane * 0.47;
        float row = floor(rise / cellSpacing - scroll + 0.5);
        float seed = hash21(vec2(row, 17.0 + lane * 11.0));
        float cellRise = (row + scroll) * cellSpacing + (seed - 0.5) * tongueHeight * 0.18;
        float progress = cellRise / height;
        float neckHeight = mix(0.39, 0.72, seed);
        float start = neckHeight - 0.24;
        float end = min(0.96, neckHeight + 0.30);
        float opening = smoothstep(start + 0.04, neckHeight + 0.02, progress);
        float retreat = smoothstep(neckHeight, end, progress);

        // Advect the fold and the cutting cell in the same coordinates.
        float u = (rise - cellRise) / tongueHeight + 0.37;
        float edgeX = side * x - radius;
        float drift = max(0.0, progress - neckHeight + 0.03) * width * 1.95
                    * smoothstep(neckHeight - 0.03, neckHeight + 0.04, progress);
        float curl = mix(1.55, 2.28, activity) * mix(0.91, 1.15, seed);
        float sweep = smoothstep(0.03, 0.77, u) - 0.22 * smoothstep(0.69, 1.0, u);
        float centre = mix(-1.24, -0.54, opening) + drift + curl * sweep;
        float halfWidth = max(1.20, width * mix(0.21, 0.25, seed));
        float lip = halfWidth * (1.0 - 0.83 * smoothstep(0.52, 1.0, u));
        float fold = min(lip - abs(edgeX - centre),
                         tongueHeight * min(u - retreat * 0.70, 1.0 - u));
        float life = smoothstep(start - 0.04, start + 0.09, progress)
                   * (1.0 - smoothstep(end - 0.10, end, progress));
        density = max(density, fold - (1.0 - life * rootMask) * (halfWidth + 0.30));

        // Sample distance to the jittered cell site within this narrow strip.
        // The cut moves inward across the neck and then up through the tail.
        float cutX = mix(1.06, -0.52, opening) + 0.32 * drift - 0.48 * upperEdge;
        float cutU = mix(-0.08, 0.36, opening) + 0.24 * retreat;
        vec2 cellOffset = vec2((edgeX - cutX) / max(1.75, width * 0.37),
                               (u - cutU) * tongueHeight / max(1.05, tongueHeight * 0.36));
        float cellBite = 1.0 - smoothstep(0.57, 1.0, length(cellOffset));
        float edgeMask = smoothstep(-max(1.65, radius * 0.55), -0.20, edgeX);
        float cutLife = smoothstep(start, start + 0.12, progress)
                      * (1.0 - smoothstep(end - 0.02, end + 0.09, progress));
        erosion = max(erosion, cellBite * edgeMask * rootMask * cutLife * mix(2.55, 3.65, opening));
    }

    vec2 currentCoord = vec2(across * 3.7 + 2.1, rise * 0.24) - t * vec2(0.16, 0.88);
    float currents = fbm(currentCoord);
    float silhouette = density - erosion;
    float softEdge = smoothstep(0.18, 0.62, y) * (1.0 - smoothstep(0.20, 1.75, silhouette));
    float edgeErosion = min(width * 0.20, 1.35) * softEdge * (1.0 - smoothstep(0.22, 0.61, currents));
    float upper = smoothstep(1.2, 5.0, rise);
    float bodyHeat = mix(0.35, 0.14, upper) + currents * mix(0.30, 0.22, upper);
    float outerHeat = mix(0.26, 0.49, currents);
    float heat = mix(outerHeat, bodyHeat, smoothstep(-0.40, 0.72, body));
    float coreDistance = length(vec2(p.x / max(0.85, width * 0.23), (rise - 0.85) / 1.20));
    float core = 1.0 - smoothstep(0.34, 1.0, coreDistance);
    heat = mix(heat, 1.0, core);

    // Dim the flame across the green experience digits.
    float levelArea = (1.0 - smoothstep(5.0, 9.0, abs(p.x)))
                    * smoothstep(1.0, 3.25, p.y) * (1.0 - smoothstep(9.0, 13.0, p.y));
    heat -= 0.72 * levelArea * max(0.0, heat - 0.37);

    float alpha = smoothstep(-0.25, 0.65, silhouette - edgeErosion) * smoothstep(-0.10, 0.64, rise)
                * (1.0 - smoothstep(height - 0.64, height + 0.10, rise));
    alpha *= smoothstep(0.0, 0.04, sanity) * mix(0.76, 1.0, sqrt(sanity));
    alpha *= smoothstep(HudOrigin.y + 0.5, HudOrigin.y + 2.5, pixel.y);
    // Blend toward red-orange below 60% remaining sanity, fully warm at 25%.
    float danger = 1.0 - smoothstep(0.25, 0.60, sanity);
    fragColor = vec4(palette(heat, danger), alpha);
}
