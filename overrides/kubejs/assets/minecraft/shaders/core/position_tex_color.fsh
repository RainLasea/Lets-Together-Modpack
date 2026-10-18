#version 150

// Fixed screen-pixel transition grain with soft threshold changes.
// All unmarked textures retain Minecraft 1.21.1's original shader behavior.
uniform sampler2D Sampler0;
uniform vec4 ColorModulator;
in vec2 texCoord0;
in vec4 vertexColor;
out vec4 fragColor;

const float SKY_DITHER_PIXEL_SIZE = 2.0;
const float SKY_COLOR_DITHER_STRENGTH = 0.45;
const float SKY_HORIZON_DITHER_STRENGTH = 0.20;
const float SKY_THRESHOLD_SOFTNESS = 0.06;
const float SKY_TRANSITION_START = 0.32;
const float SKY_TRANSITION_END = 0.68;

// Standard ordered threshold matrix, calculated from integer bits.
float skyThreshold(vec2 cell) {
    ivec2 p = ivec2(mod(cell, 8.0));
    float rank = 0.0;
    float weight = 16.0;
    for (int bit = 0; bit < 3; bit++) {
        int x = (p.x >> bit) & 1;
        int y = (p.y >> bit) & 1;
        rank += float(((x ^ y) << 1) | y) * weight;
        weight *= 0.25;
    }
    return (rank + 0.5) / 64.0;
}

float skyCoverage(float blend) {
    vec2 cell = floor(gl_FragCoord.xy / SKY_DITHER_PIXEL_SIZE);
    float threshold = skyThreshold(cell);
    // A soft threshold changes continuously as a transition moves across the
    // grid. Separate strengths keep color pixels readable and the horizon soft.
    float coverage = smoothstep(threshold - SKY_THRESHOLD_SOFTNESS,
                                threshold + SKY_THRESHOLD_SOFTNESS, blend);
    float transition = smoothstep(0.0, 0.10, blend) * smoothstep(0.0, 0.10, 1.0 - blend);
    return mix(blend, coverage, transition);
}

void main() {
    vec4 color = texture(Sampler0, texCoord0) * vertexColor;
    ivec2 size = textureSize(Sampler0, 0);
    if (all(equal(size, ivec2(2048, 1024)))) {
        ivec4 marker = ivec4(round(texelFetch(Sampler0, ivec2(0, 1023), 0) * 255.0));
        ivec4 guard = ivec4(round(texelFetch(Sampler0, ivec2(1, 1023), 0) * 255.0));
        bool sky = all(equal(marker.rgb, ivec3(17, 31, 47)))
            && (marker.a == 253 || marker.a == 252)
            && all(equal(guard, ivec4(83, 101, 127, 251)));
        if (sky) {
            // Six solid color bands, with grain only in the short transition
            // around each boundary. Grain never comes from spherical UVs.
            float ramp = clamp(texCoord0.y * 2.0, 0.0, 1.0) * 5.0;
            float lower = floor(ramp);
            float upper = min(lower + 1.0, 5.0);
            float blend = smoothstep(SKY_TRANSITION_START, SKY_TRANSITION_END, fract(ramp));
            float coverage = mix(blend, skyCoverage(blend), SKY_COLOR_DITHER_STRENGTH);
            vec3 lowColor = texelFetch(Sampler0, ivec2(1024, int(round(lower * 102.4))), 0).rgb;
            vec3 highColor = texelFetch(Sampler0, ivec2(1024, int(round(upper * 102.4))), 0).rgb;
            vec3 skyColor = mix(lowColor, highColor, coverage);

            // Only the horizon's *spatial* transition is stippled. Leave the
            // entire layer's day/night fade smooth, including solid sky areas.
            float horizon = smoothstep(0.0, 0.20, 1.0 - texCoord0.y * 2.0);
            horizon = mix(horizon, skyCoverage(horizon), SKY_HORIZON_DITHER_STRENGTH);
            float alpha = clamp(vertexColor.a * ColorModulator.a * horizon, 0.0, 1.0);
            if (alpha <= 0.0) discard;
            fragColor = vec4(skyColor * vertexColor.rgb * ColorModulator.rgb, alpha);
            return;
        }
    }
    if (color.a < 0.1) discard;
    fragColor = color * ColorModulator;
}
