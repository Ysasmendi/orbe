// Territories of the past, painted over the relief. The first texture gives
// way to the second one by dissolving or from a line on the screen onwards.
// They share two pictures with the simulated world, which is never on show at
// the same time: devices only promise sixteen pictures for the whole shader.
uniform sampler2D worldMap;
uniform sampler2D worldPalette;
uniform vec2 pastSoft;
uniform float pastMix;
uniform float pastSplit;

vec3 centuries(vec3 colour,float ground){
  // The blurred copies widen the edges that nobody can place exactly.
  vec4 from=texture2D(worldMap,vEarth,pastSoft.x);
  vec4 to=texture2D(worldPalette,vEarth,pastSoft.y);
  vec4 tint=mix(from,to,pastSplit>=0.?step(pastSplit,gl_FragCoord.x):pastMix);
  if(tint.a<.004)return colour;
  float light=dot(colour,vec3(.25,.62,.13));
  vec3 painted=mix(colour*.62,tint.rgb/tint.a*(.2+1.12*light),.7);
  return mix(colour,painted,tint.a*ground);
}
