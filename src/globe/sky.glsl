// The forward-scattered colour is shared by the sky, distant mountain
// silhouettes and water. At the horizon the two render passes must agree.
uniform vec3 sun;
uniform highp sampler3D vapor;
uniform bool highQuality;
uniform bool interactive;
uniform float localView;
uniform sampler2D grain;
uniform float drift;
uniform bool showClouds;

float twilight(float h){
  return smoothstep(-.24,-.018,h)*(1.-smoothstep(.015,.39,h));
}

vec3 horizonColor(float h,float mu){
  float day=smoothstep(-.19,.25,h);
  float nearSun=pow(max(0.,mu),4.);
  vec3 horizon=mix(vec3(.045,.077,.143),vec3(.748,.847,.946),day);
  vec3 sunset=mix(vec3(.638,.491,.582),vec3(1.,.616,.337),.16+.84*nearSun);
  horizon=mix(horizon,sunset,twilight(h));
  return horizon+nearSun*vec3(.19,.132,.068)*smoothstep(-.2,.01,h);
}

vec3 discLight(float h){
  return mix(vec3(1.08,.47,.21),vec3(1.,.984,.923),smoothstep(-.045,.33,h));
}

// Use the very same sky radiance on the far terrain and the sky dome.
// A uniform fog colour would otherwise leave a band across the horizon.
float skyElevation(vec3 dir,vec3 up){
  float radius=6371.0088/length(cameraPosition);
  return max(0.,dot(dir,up)+sqrt(max(0.,1.-radius*radius)));
}

vec3 clearAir(float h,float mu,float elevation){
  float day=smoothstep(-.17,.23,h);
  vec3 horizon=horizonColor(h,mu);
  vec3 zenith=mix(vec3(.008,.015,.045),vec3(.07,.289,.594),day);
  vec3 sky=mix(horizon,zenith,1.-exp(-elevation*5.7));
  sky+=twilight(h)*vec3(.226,.096,.132)*exp(-abs(elevation-.08)*12.);
  float a=max(mu,0.);
  vec3 radiance=discLight(h)*smoothstep(-.15,.016,h+.05);
  return sky+radiance*(.157*pow(a,10.)+.27*pow(a,196.)+.38*pow(a,2490.));
}

// Advect a volume, not the screen coordinates. Both the cloud rays and the
// shallow valley fog sample the same field of water vapour.
float moisture(vec3 pos){
  vec3 p=pos*.026+vec3(drift*4.6,0.,drift*2.7);
  return texture(vapor,p).r*.74+texture(vapor,p*3.13+vec3(.1,drift,0.)).r*.26;
}
