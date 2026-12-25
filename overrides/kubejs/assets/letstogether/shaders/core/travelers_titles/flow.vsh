#version 150

in vec3 Position;
in vec4 Color;
in vec2 UV0;

uniform mat4 ModelViewMat;
uniform mat4 ProjMat;
uniform vec2 TitleOrigin;
uniform vec2 TitleSize;

out vec2 texCoord;
out vec2 flowCoord;
out vec4 vertexColor;

void main() {
    gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
    texCoord = UV0;
    flowCoord = (Position.xy - TitleOrigin) / max(TitleSize, vec2(1.0));
    vertexColor = Color;
}
