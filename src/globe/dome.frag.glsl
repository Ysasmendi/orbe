// Deep sky behind the planet, with the sun and the moon at their real size.
varying vec3 vDir;
uniform float aries;
uniform sampler2D galaxy;
uniform float strength;

void main(){
  vec3 dir=normalize(vDir);
  float s=sin(aries), c=cos(aries);
  vec3 star=vec3(c*dir.x-s*dir.z,dir.y,c*dir.z+s*dir.x);
  vec2 uv=vec2(atan(star.x,star.z)*.15915494+.5,.5-asin(clamp(star.y,-1.,1.))*.31830989);
  vec3 milky=textureLod(galaxy,uv,0.).rgb;
  vec3 dust=texture(vapor,star*1.7).rrr*.6+texture(vapor,star*5.3+.3).rrr*.4;
  vec3 colour=vec3(.0075,.0105,.022)+vec3(.005,.008,.017)*smoothstep(.35,.7,dust.r);
  colour+=milky*milky*(.35+.95*dust.r)*vec3(.86,.88,1.);
  float angle=length(dir-sun);
  colour=mix(colour,vec3(1.,.985,.95),1.-smoothstep(.0044,.0052,angle));
  colour+=vec3(.95,.82,.62)*exp(-angle*34.)*.5*strength;
  if(moon.w>.5){
    vec3 toMoon=normalize(moon.xyz-cameraPosition);
    float size=1737.4/length(moon.xyz-cameraPosition);
    vec3 off=(dir-toMoon*dot(dir,toMoon))/size;
    float r=dot(off,off);
    if(r<1.15 && dot(dir,toMoon)>0.){
      vec3 face=normalize(off-toMoon*sqrt(max(0.,1.-r)));
      float light=smoothstep(-.02,.45,dot(face,sun));
      float maria=smoothstep(.42,.62,texture(vapor,face*.31+.2).r);
      vec3 rock=vec3(.93,.90,.85)*mix(1.,.62,maria);
      colour=mix(colour,rock*(light+.018)+vec3(.004,.006,.012),1.-smoothstep(.93,1.06,r));
    }
  }
  gl_FragColor=vec4(colour,1.);
}
