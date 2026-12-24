// Auroras over the average oval around the geomagnetic poles. The shape and
// place follow the usual oval of a quiet night, not a forecast.
attribute vec4 place;
uniform vec3 sun;
varying vec3 vWorld;
varying float vRound;
varying float vLat;
varying float vNight;
varying float vHeight;
varying float vPole;

void main(){
  // Geomagnetic poles of IGRF-13 for 2025: 80.8 N 72.8 W and its antipode.
  const vec3 axis=vec3(-.152755,.987136,.047292);
  vec3 pole=axis*place.z;
  // Measure longitude from magnetic midnight, where the oval is widest.
  vec3 noon=normalize(sun-pole*dot(sun,pole)+vec3(1e-5,0.,0.));
  vec3 side=cross(pole,noon);
  float a=place.x;
  vec3 out_=-noon*cos(a)+side*sin(a);
  vec3 up=pole*sin(place.y)+out_*cos(place.y);
  float centre=radians(71.5-4.5*cos(a));
  vLat=(place.y-centre)/radians(1.);
  vRound=a+atan(noon.x,noon.z)*place.z;
  vHeight=place.w;
  vPole=place.z;
  vNight=1.-smoothstep(-.30,-.06,dot(up,sun));
  vWorld=up*6371.0088*(1.012+.034*place.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
//---
varying vec3 vWorld;
varying float vRound;
varying float vLat;
varying float vNight;
varying float vHeight;
varying float vPole;
uniform float drift;
uniform float orbital;

void main(){
  if(vNight<=.001)discard;
  float t=drift*26.;
  float turn=vRound*.15915494;
  float sway=(textureLod(grain,vec2(turn*3.+t*.5,.13+vPole*.2+t*.31),3.).r-.5)*7.
            +(textureLod(grain,vec2(turn*9.-t*.8,.57+t*.5),2.).g-.5)*2.6;
  float first=exp(-pow((vLat+sway)*.95,2.));
  float second=.55*exp(-pow((vLat-2.6+sway*1.25)*.85,2.));
  float broad=.16*exp(-pow(vLat*.22,2.));
  float rays=.35+1.3*smoothstep(.38,.72,textureLod(grain,vec2(turn*26.,.31+t*.9),0.).b);
  float patchy=smoothstep(.30,.62,textureLod(grain,vec2(turn*2.-t*.35,.77),3.).b*.9+.08);
  float body=(first+second)*rays+broad;
  float rise=exp(-vHeight*2.3);
  vec3 tone=mix(vec3(.10,1.,.42),vec3(.62,.16,.86),smoothstep(.25,.95,vHeight));
  float light=body*rise*patchy*vNight*.23;
  gl_FragColor=vec4(tone*light*smoothstep(.1,.8,orbital),1.);
}
