// The planet seen from afar. Distances here are in Earth radii.
//
// Air is a single-scattering model with Rayleigh, haze and ozone. Its layers
// are about six times deeper than the real ones, which would be thinner than
// one pixel at this distance. The optical depths are the real ones, so the
// limb, the dusk and the reddened light keep their colours.
uniform float fine;      // 0 light quality, 1 balanced, 2 Ultra
uniform vec4 moon;       // kilometres from the centre, 0 when it is not drawn
uniform float studio;    // even light for maps that must be read everywhere

const float AIR_TOP=1.052;
const float AIR_H=.0082;
const float HAZE_H=.0034;
const vec3 AIR_TAU=vec3(.046,.108,.265);
const vec3 HAZE_TAU=vec3(.022);
const vec3 OZONE_TAU=vec3(.022,.052,.004);
const float SUN_KM=149597870.;

// Schüler's approximation to the Chapman function: how much air a ray
// crosses compared with looking straight up.
float airMass(float x,float mu){
  float c=sqrt(1.5707963*x);
  if(mu>=0.)return c/((c-1.)*mu+1.);
  float s=sqrt(max(0.,1.-mu*mu));
  float bulge=2.*c*exp(min(40.,x*(1.-s)))*sqrt(s);
  return bulge-c/((c-1.)*-mu+1.);
}

/** Sunlight that is left after crossing the air down to a point. */
vec3 sunlightAt(float radius,float mu){
  float h=max(0.,radius-1.);
  float air=exp(-h/AIR_H), haze=exp(-h/HAZE_H);
  float m=airMass(radius/AIR_H,mu);
  float n=airMass(radius/HAZE_H,mu);
  vec3 tau=AIR_TAU*air*m+HAZE_TAU*haze*n+OZONE_TAU*min(m,14.)*smoothstep(.05,.0,h);
  return exp(-min(tau,vec3(60.)));
}

// Fraction of the solar disc that the Moon leaves uncovered at a place.
float moonShade(vec3 km){
  if(moon.w<.5)return 1.;
  vec3 toMoon=moon.xyz-km;
  float far=length(toMoon);
  vec3 toSun=normalize(sun-km/SUN_KM);
  float apart=length(toMoon/far-toSun);
  if(dot(toMoon,toSun)<0.)return 1.;
  float discSun=.0046525, discMoon=1737.4/far;
  float inner=abs(discMoon-discSun), outer=discMoon+discSun;
  float cover=1.-smoothstep(0.,1.,clamp((apart-inner)/(outer-inner),0.,1.));
  return 1.-cover*min(1.,discMoon*discMoon/(discSun*discSun));
}
// The eye adapts. A half-covered sun hardly looks dimmer.
float adapted(float light){return .035+.965*pow(light,.42);}

float airPhase(float mu){return .0596831*(1.+mu*mu);}
float hazePhase(float mu){
  const float g=.77;
  return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
}

/** Light scattered towards the eye between two distances, and what passes. */
vec3 scatter(vec3 origin,vec3 dir,float from,float to,float steps,out vec3 through){
  float size=(to-from)/steps;
  vec3 depth=vec3(0.), air=vec3(0.), haze=vec3(0.);
  for(int i=0;i<20;i++){
    if(float(i)>=steps)break;
    vec3 p=origin+dir*(from+(float(i)+.5)*size);
    float radius=length(p);
    float h=max(0.,radius-1.);
    float a=exp(-h/AIR_H)/AIR_H*size, z=exp(-h/HAZE_H)/HAZE_H*size;
    vec3 here=AIR_TAU*a+HAZE_TAU*z;
    vec3 light=sunlightAt(radius,dot(p,sun)/radius)*exp(-depth-here*.5);
    air+=light*a;
    haze+=light*z;
    depth+=here;
  }
  float mu=dot(dir,sun);
  through=exp(-depth);
  return 21.*(air*AIR_TAU*airPhase(mu)+haze*HAZE_TAU*hazePhase(mu));
}

vec3 expose(vec3 value){
  // Keep the hue of saturated highlights instead of clipping each channel.
  float peak=max(value.r,max(value.g,value.b));
  float mapped=peak<.62 ? peak : .62+.38*(1.-exp((.62-peak)/.38));
  value*=mapped/max(peak,.0001);
  return mix(value,vec3(mapped),smoothstep(1.,4.,peak)*.6);
}
