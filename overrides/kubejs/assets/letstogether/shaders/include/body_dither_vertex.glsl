// Body-only marker in an otherwise unused bit of the block-light coordinate.
// Clear it before the ordinary light-map lookup so lighting remains unchanged.
flat out int ltBody;
out vec3 ltBodyPosition;

ivec2 lt_body_light(ivec2 light, vec3 position) {
    ltBody = (light.x & 16384) != 0 ? 1 : 0;
    ltBodyPosition = position;
    return ivec2(light.x & 16383, light.y);
}
