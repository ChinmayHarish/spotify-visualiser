varying vec2 vUv;
varying float vVisibility;
varying vec4 vTextureCoords;

uniform sampler2D uWrapperTexture;
uniform sampler2D uAtlas;
uniform sampler2D uBlurryAtlas;

void main() {
    // Sample the card wrapper texture (spt-3.png overlay)
    vec4 texel = texture2D(uWrapperTexture, vUv);

    // Discard fully transparent pixels (outside the card shape)
    if (texel.a < 0.01) discard;

    // Get UV coordinates for this specific image in the texture atlas
    float xStart = vTextureCoords.x;
    float xEnd   = vTextureCoords.y;
    float yStart = vTextureCoords.z;
    float yEnd   = vTextureCoords.w;

    // Map card UV to atlas UV — invert Y since atlas is packed top-to-bottom
    vec2 atlasUV = vec2(
        mix(xStart, xEnd, vUv.x),
        mix(yStart, yEnd, 1.0 - vUv.y)
    );

    vec4 atlasTexel  = texture2D(uAtlas, atlasUV);
    vec4 blurryTexel = texture2D(uBlurryAtlas, atlasUV);

    // Use the album cover where the wrapper is transparent/dark (blue channel < 0.1)
    // Otherwise show the wrapper texture with a blurry atlas background
    vec4 color;
    if (texel.b < 0.1 && texel.a > 0.5) {
        // Album art area — show the crisp atlas texture with a slight boost
        color = atlasTexel;
        color.rgb *= 1.05;
    } else {
        // Card frame area — overlay wrapper on top of blurry background
        color = mix(blurryTexel * 0.6, texel, texel.a);
    }

    color.rgb = clamp(color.rgb, 0.0, 1.0);
    color.a  *= vVisibility;
    gl_FragColor = color;
}