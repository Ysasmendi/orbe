uniform vec3 sun;
uniform float localView;
uniform sampler2D grain;
uniform float drift;
uniform bool showClouds;
varying vec3 vPosition;

// A local tangent plane gives the clouds depth as the view passes from
// the curved limb to the horizon. Keep the sky fixed to the planet.
vec3 daylightSky(vec3 dir){
  vec3 up=normalize(cameraPosition);
  vec3 east=normalize(vec3(up.z,0.,-up.x));
  vec3 north=cross(up,east);
  float radius=6371.0088/length(cameraPosition);
  float elevation=max(0.,dot(dir,up)+sqrt(max(0.,1.-radius*radius)));
  float sunlight=smoothstep(.04,1.,dot(sun,dir));
  vec3 horizon=vec3(.76,.843,.906)+vec3(.08,.039,.0)*sunlight;
  vec3 sky=mix(horizon,vec3(.115,.395,.72),1.-exp(-elevation*6.2));
  sky+=vec3(.13,.103,.08)*sunlight;
  if(showClouds && elevation>.001){
    vec2 uv=vec2(dot(dir,east),dot(dir,north))*.0054/(elevation+.033);
    uv+=up.xy*.12+vec2(drift*4.,.02);
    float vapor=texture2D(grain,uv).r*.52+
      texture2D(grain,uv*2.9).g*.28+
      texture2D(grain,uv*6.6).b*.135+
      texture2D(grain,uv*14.1).g*.065;
    float cloud=smoothstep(.49,.72,vapor)*smoothstep(.0,.13,elevation);
    sky=mix(sky,vec3(.97,.967,.95),cloud*.64);
  }
  return sky;
}

void main(){
  vec3 dir=normalize(vPosition-cameraPosition);
  if(localView>=.999){
    gl_FragColor=vec4(daylightSky(dir),1.);
    return;
  }
  float distanceToCenter=length(cross(cameraPosition,dir));
  float d=max(0.,distanceToCenter/6371.0088-1.);
  vec3 tangent=normalize(cameraPosition-dir*dot(cameraPosition,dir));
  float a=dot(tangent,sun);
  float facing=smoothstep(-.9,.85,a);
  float daylight=.36+.64*facing;
  float highlight=pow(max(0.,a*1.18),18.);
  float inner=exp(-d*132.);
  float outer=exp(-d*27.);
  float haze=exp(-d*8.);
  float light=inner*.86+outer*.47+haze*.17;
  vec3 blue=vec3(.075,.34,.99)*outer+vec3(.19,.43,.65)*inner;
  blue+=vec3(.07,.17,.48)*haze + vec3(.53,.57,.53)*pow(inner,2.);
  blue+=vec3(.6,.56,.45)*highlight*(inner+.18*outer);
  blue*=daylight;
  vec3 glow=blue;
  if(localView>0.)glow=mix(blue,daylightSky(dir),localView);
  float opacity=mix(min(1.,light*daylight),1.,localView);
  gl_FragColor=vec4(glow,opacity);
}
