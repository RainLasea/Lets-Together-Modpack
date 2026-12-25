flat in int ltBody;
in vec3 ltBodyPosition;

void lt_body_dither() {
    if (ltBody == 0) return;

    // Keep the upper body clear of the eye. Using its height keeps front/back faces and armor
    // at the same coverage, so the layer behind cannot fill the front layer's transparent holes.
    float clearance = max(abs(ltBodyPosition.y), length(ltBodyPosition.xz) * 0.45);
    float coverage = smoothstep(0.22, 0.68, clearance);
    ivec2 cell = ivec2(floor(gl_FragCoord.xy / 2.0));
    int x = cell.x & 3;
    int y = cell.y & 3;
    int rank = ((x ^ y) & 1) * 8 + (y & 1) * 4
             + (((x >> 1) ^ (y >> 1)) & 1) * 2 + ((y >> 1) & 1);
    if (coverage <= (float(rank) + 0.5) / 16.0) discard;
}
