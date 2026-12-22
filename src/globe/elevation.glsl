// Filtering the two bytes of a Terrarium sample independently can give
// spurious contour bands on GPUs that round each filtered channel. Decode
// to metres first. An extra pixel around each tile covers the half-pixel
// footprint of the sample at a shared edge.
vec3 heightTexel(sampler2D source, ivec2 at) {
  vec4 bytes = floor(texelFetch(source,at,0)*255. + .5);
  return vec3(bytes.r*256.+bytes.g-32768.,(bytes.ba-128.)/74.);
}
vec3 heightAndSlope(sampler2D source, vec2 uv) {
  vec2 texel=uv*vec2(textureSize(source,0))-.5;
  ivec2 a=ivec2(floor(texel));
  vec2 t=fract(texel);
  vec3 n=mix(heightTexel(source,a),heightTexel(source,a+ivec2(1,0)),t.x);
  vec3 s=mix(heightTexel(source,a+ivec2(0,1)),heightTexel(source,a+ivec2(1,1)),t.x);
  return mix(n,s,t.y);
}
